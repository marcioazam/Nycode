// Item 17 of the headless-lean extension (docs/specs/0002-headless-lean.md): a reminder when a bash call leaves a process
// running with a relative path to a file that the request names by its absolute path.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	leftRunningReminder,
	livePids,
	relativeProcess,
	requestPaths,
	startsInBackground,
} from "../../../src/extensions/headless-lean/processes/left-running.ts";

const IMAGE = "/app/isos/win311.img";
let proc: string;

beforeEach(() => {
	proc = mkdtempSync(join(tmpdir(), "hn15-proc-"));
});
afterEach(() => {
	rmSync(proc, { recursive: true, force: true });
});

/** An entry of a fake /proc: the directory of the process (a dangling link is fine), its arguments and its environment. */
function addProcess(pid: string, cwd: string, argv: string[], environ = "HOME=/root\0"): void {
	mkdirSync(join(proc, pid));
	writeFileSync(join(proc, pid, "environ"), environ);
	symlinkSync(cwd, join(proc, pid, "cwd"));
	writeFileSync(join(proc, pid, "cmdline"), argv.map((arg) => `${arg}\0`).join(""));
}

describe("requestPaths", () => {
	it("finds the absolute paths of a request, not those of URLs or relative paths", () => {
		const request =
			"Your image is in `/app/isos/win311.img`. Serve http://localhost:8080/hello.html from src/web/x.js and //cdn/y, log to /var/log/a.log.";
		expect([...requestPaths(request)]).toEqual([IMAGE, "/var/log/a.log"]);
	});
});

describe("startsInBackground", () => {
	it.each([
		"python s.py &",
		"nohup x",
		"(sleep 9 &)",
		"setsid qemu",
		"qemu -daemonize",
		"service nginx start",
	])("%s may leave a process", (command) => {
		expect(startsInBackground(command)).toBe(true);
	});

	it.each(["a && b", "make 2>&1 | tail", "ls &>/dev/null", "cat a b"])("%s does not", (command) => {
		expect(startsInBackground(command)).toBe(false);
	});
});

describe("relativeProcess", () => {
	it.each([
		["an argument", "/app", ["qemu", "-hda", "isos/win311.img"]],
		["a value after = and before a comma", "/app/isos", ["qemu", "-drive", "file=win311.img,format=raw"]],
		["a path with ..", "/app/run", ["qemu", "../isos/win311.img"]],
		["the file a script gets", "/app", ["/usr/bin/python3.13", "-u", "vm.py", "isos/win311.img"]],
	])("finds %s that resolves to a path of the request", (_case, cwd, argv) => {
		addProcess("812", cwd, argv);
		expect(relativeProcess(["812"], new Set([IMAGE]), proc)).toEqual({ pid: "812", path: IMAGE });
	});

	it("finds a daemon that moved to / by the directory where the shell started it", () => {
		addProcess("812", "/", ["qemu", "-hda", "win311.img", "-daemonize"], "OLDPWD=/tmp\0PWD=/app/isos\0HOME=/root\0");
		expect(relativeProcess(["812"], new Set([IMAGE]), proc)).toEqual({ pid: "812", path: IMAGE });
	});

	it("ignores the full path, another file, the program name, an interpreter's script and a process that ended", () => {
		addProcess("1", "/app", ["qemu", "-hda", IMAGE]);
		addProcess("2", "/app", ["qemu", "-hda", "isos/other.img"]);
		addProcess("3", "/app/isos", ["win311.img", "-x"]);
		addProcess("4", "/app/isos", ["python", "-u", "win311.img", "8000"]);
		addProcess("5", "/app/isos", ["timeout", "60", "/usr/bin/python3", "win311.img"]);
		expect(relativeProcess(["1", "2", "3", "4", "5", "999"], new Set([IMAGE]), proc)).toBeUndefined();
	});

	it.each([
		["python3", "-W", "ignore", "server.py", "--port", "80"],
		["node", "--max-old-space-size", "512", "server.py"],
		["bash", "-c", "cd /app && ./x", "server.py"],
	])("ignores the script after an option that takes a value: %s %s %s", (...argv) => {
		addProcess("8", "/app", argv);
		expect(relativeProcess(["8"], new Set(["/app/server.py"]), proc)).toBeUndefined();
	});

	it("ignores the directory itself as an argument", () => {
		addProcess("6", "/app", ["server", "--root", ".", "--parent", "../app/"]);
		expect(relativeProcess(["6"], new Set(["/app"]), proc)).toEqual({ pid: "6", path: "/app" });
		addProcess("7", "/app", ["server", "--root", ".", "./"]);
		expect(relativeProcess(["7"], new Set(["/app"]), proc)).toBeUndefined();
	});
});

it("lists the process directories, and nothing where there is no /proc", () => {
	addProcess("7", "/", ["x"]);
	mkdirSync(join(proc, "self"));
	expect([...livePids(proc)]).toEqual(["7"]);
	expect([...livePids(join(proc, "missing"))]).toEqual([]);
});

it("says what to do and when not to", () => {
	expect(leftRunningReminder({ pid: "812", path: IMAGE })).toBe(
		"<system-reminder>Your last bash call left process 812 running, and its command line has a relative path to /app/isos/win311.img. Start it again with the path as the request writes it, unless a restart would lose or repeat work: whoever inspects or restarts that process later sees only its command line.</system-reminder>",
	);
});
