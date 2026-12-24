/**
 * Item 17 of the headless-lean extension (docs/specs/0002-headless-lean.md): a `bash` call that leaves a process running
 * with a relative path to a file that the request names by its absolute path. The reminder goes in a user message after
 * the tool result, not in the result: the model takes an instruction inside a tool result for a prompt injection.
 * Linux only, since it reads /proc.
 */
import { readdirSync, readFileSync, readlinkSync } from "node:fs";
import { posix } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions/types.ts";
import { wrapSystemReminder } from "../../_shared/util/system-reminder.ts";

/** `/app/data.db` in the text of a request; not the path of a URL nor a part of a relative path. */
const ABSOLUTE_PATH = /(?<![\w.$~/:])\/(?:[\w.+-]+\/)*[\w.+-]*[\w+-]/g;
/** An `&` that is not part of `&&`, `>&` or `&>`, or a word that detaches a process. */
const BACKGROUND = /(?<![&>|])&(?![&>])|\b(?:nohup|setsid|disown|start|Popen)\b|daemon/;
/** `python server.py` is how a program is started, not a file it was given: the script does not count. */
const INTERPRETER = /^(?:python[\d.]*|node|bun|deno|(?:ba|da|z)?sh|Rscript|ruby|perl|php)$/;
const SCRIPT = /\.(?:py|[cm]?[jt]s|sh|rb|pl|php|R)$/;

/** A call that returns at once (`server --db x.db &`) may be read before its process runs the program: look twice. */
const SECOND_LOOK_MS = 100;

interface LeftProcess {
	pid: string;
	/** The absolute path of the request that the process got as a relative one. */
	path: string;
}

export function requestPaths(request: string): Set<string> {
	return new Set(request.match(ABSOLUTE_PATH));
}

/** Whether to look for a process after `command`; a cheap filter, so most commands cost nothing. */
export function startsInBackground(command: string): boolean {
	return BACKGROUND.test(command);
}

export function livePids(proc = "/proc"): Set<string> {
	try {
		return new Set(readdirSync(proc).filter((name) => /^\d+$/.test(name)));
	} catch {
		return new Set(); // no /proc on this system
	}
}

/**
 * The arguments that a program got: of an interpreter (also behind a wrapper, `timeout 60 python x.py`), those after its
 * script. An option of the interpreter may take a value (`-W ignore`), so the script is the first name of a script file,
 * and the first argument that is not an option only when there is none.
 */
function fileArguments(argv: string[]): string[] {
	const interpreter = argv.findIndex((arg) => INTERPRETER.test(posix.basename(arg)));
	if (interpreter < 0) return argv.slice(1);
	const rest = argv.slice(interpreter + 1);
	const named = rest.findIndex((arg) => SCRIPT.test(arg));
	return rest.slice((named >= 0 ? named : rest.findIndex((arg) => !arg.startsWith("-"))) + 1);
}

/** The first of `pids` with a relative argument, or a relative value inside one (`file=x.img,format=raw`), that is one of `paths`. */
export function relativeProcess(
	pids: Iterable<string>,
	paths: ReadonlySet<string>,
	proc = "/proc",
): LeftProcess | undefined {
	for (const pid of pids) {
		let dirs: string[];
		let args: string[];
		try {
			// A daemon moves to `/` once it runs (`qemu -daemonize`): PWD is the directory where the shell started it.
			const pwd = /(?:^|\0)PWD=(\/[^\0]*)/.exec(readFileSync(`${proc}/${pid}/environ`, "utf8"))?.[1];
			dirs = [readlinkSync(`${proc}/${pid}/cwd`), ...(pwd ? [pwd] : [])];
			args = fileArguments(readFileSync(`${proc}/${pid}/cmdline`, "utf8").split("\0"));
		} catch {
			continue; // it ended, or belongs to another user
		}
		for (const piece of args.flatMap((arg) => arg.split(/[=,:]/))) {
			if (piece.startsWith("/") || /^[./]*$/.test(piece)) continue; // `.` is a directory, not a name
			const path = dirs.map((dir) => posix.resolve(dir, piece)).find((full) => paths.has(full));
			if (path) return { pid, path };
		}
	}
	return undefined;
}

export function leftRunningReminder({ pid, path }: LeftProcess): string {
	return wrapSystemReminder(
		`Your last bash call left process ${pid} running, and its command line has a relative path to ${path}. Start it again with the path as the request writes it, unless a restart would lose or repeat work: whoever inspects or restarts that process later sees only its command line.`,
	);
}

/** Watches the bash calls of the runs that `applies` accepts and sends the reminder, once for each file. */
export function registerLeftRunning(nycode: ExtensionAPI, applies: (ctx: ExtensionContext) => boolean): void {
	const paths = new Set<string>();
	const pidsBefore = new Map<string, Set<string>>();
	nycode.on("before_agent_start", (event, ctx) => {
		if (event.messageType === "user" && applies(ctx)) for (const path of requestPaths(event.prompt)) paths.add(path);
		return undefined;
	});
	nycode.on("tool_call", (event) => {
		if (paths.size > 0 && event.toolName === "bash" && startsInBackground(String(event.input.command)))
			pidsBefore.set(event.toolCallId, livePids());
		return undefined;
	});
	nycode.on("tool_result", async (event) => {
		const before = pidsBefore.get(event.toolCallId);
		if (!before) return undefined;
		pidsBefore.delete(event.toolCallId);
		const find = () => {
			const started = [...livePids()].filter((pid) => !before.has(pid));
			return relativeProcess(started, paths);
		};
		const left = find() ?? (await wait(SECOND_LOOK_MS).then(find));
		if (left) {
			paths.delete(left.path);
			nycode.sendMessage(
				{ customType: "headless-left-running", content: leftRunningReminder(left), display: false },
				{ deliverAs: "steer" },
			);
		}
		return undefined;
	});
}
