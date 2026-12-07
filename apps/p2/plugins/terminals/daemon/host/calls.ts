// The agent's terminal calls (the terminal tool, `HostCall`): opening, feeding, reading, waiting on and closing
// terminals, with the answers the tool's schema carries. Calls with a key are done once, so a replayed tool call is
// not done twice.

import { tmuxKey } from "../../protocol/keys.ts";
import { plainText } from "../../protocol/plain.ts";
import {
	type HostCall,
	type HostResult,
	READ_TEXT_LIMIT,
	type TerminalInfo,
	type TerminalRead,
	type TerminalWait,
} from "../../protocol/protocol.ts";
import { capture } from "./capture.ts";
import {
	type Client,
	close,
	create,
	DEFAULT_THEME,
	type Hosted,
	input,
	send,
	sessionTerminals,
	terminals,
} from "./registry.ts";

/** Running terminals the agent may have opened in one session. */
const MAX_AGENT_TERMINALS = 8;
/** Results of calls with a key the host remembers, so a repeated call (a replayed tool call) is not done twice. */
const REMEMBERED_CALLS = 1024;
/** A `match` wait tests the plain text of at most this much of the latest output. */
const MATCH_WINDOW = 64 * 1024;
/** How long without output a `quiet` wait waits by default. */
const DEFAULT_QUIET_MS = 500;

/** Results of calls with a key, by session, operation and key; the oldest go first. */
const remembered = new Map<string, Promise<HostResult>>();

/** Runs a call and replies; the caller may cancel it while it waits. */
export function call(client: Client, id: number, request: HostCall): void {
	const cancelled = Promise.withResolvers<never>();
	cancelled.promise.catch(() => {});
	client.calls.set(id, () => cancelled.reject(new Error("cancelled")));
	const result =
		request.op === "open" || request.op === "send" || request.op === "close"
			? once(request)
			: perform(request, cancelled.promise);
	Promise.race([result, cancelled.promise])
		.then(
			(value) => send(client, { type: "reply", id, result: value }),
			(error: unknown) =>
				send(client, { type: "reply", id, error: error instanceof Error ? error.message : String(error) }),
		)
		.finally(() => client.calls.delete(id));
}

/** A call with a key, done once: a call with a key the host has seen gets the first one's result. */
function once(request: Extract<HostCall, { key: string }>): Promise<HostResult> {
	const key = JSON.stringify([request.sessionId, request.op, request.key]);
	const known = remembered.get(key);
	if (known) return known;
	// Calls with a key never wait, so nothing cancels them.
	const first = perform(request, new Promise<never>(() => {}));
	remembered.set(key, first);
	// A failed call may be tried again.
	first.catch(() => {
		if (remembered.get(key) === first) remembered.delete(key);
	});
	for (const old of remembered.keys()) {
		if (remembered.size <= REMEMBERED_CALLS) break;
		remembered.delete(old);
	}
	return first;
}

/** One call; `cancelled` rejects when the caller gives up (a wait then ends). */
async function perform(request: HostCall, cancelled: Promise<never>): Promise<HostResult> {
	switch (request.op) {
		case "list":
			return {
				kind: "list",
				windows: await Promise.all(
					sessionTerminals(request.sessionId).map(async (hosted) => {
						const job = await foreground(hosted);
						return { terminal: hosted.info, ...(job ? { foreground: job } : {}) };
					}),
				),
			};
		case "open":
			return { kind: "terminal", terminal: await openForAgent(request) };
		case "send": {
			const hosted = target(request.sessionId, request.target);
			if (hosted.info.exited) throw new Error(`window ${hosted.info.index} has exited`);
			const parts: Uint8Array[] = [];
			for (const key of request.keys) {
				const press = request.literal ? undefined : tmuxKey(key);
				const bytes = press ? hosted.vt.encodeKey(press) : new TextEncoder().encode(key);
				if (!bytes) throw new Error(`unknown key: ${key}`);
				parts.push(bytes);
			}
			if (!input(hosted, Buffer.concat(parts))) throw new Error("too much input before the program started");
			return { kind: "terminal", terminal: hosted.info };
		}
		case "cursor": {
			const hosted = target(request.sessionId, request.target);
			return { kind: "cursor", terminal: hosted.info, offset: hosted.cursor };
		}
		case "read":
			return { kind: "read", ...(await read(request, cancelled)) };
		case "capture": {
			const hosted = target(request.sessionId, request.target);
			return {
				kind: "capture",
				terminal: hosted.info,
				text: capture(hosted.vt, request.scrollback, request.escapes === true),
			};
		}
		case "close": {
			const hosted = target(request.sessionId, request.target);
			close(hosted);
			return { kind: "closed", terminalId: hosted.info.id };
		}
		case "closeSession":
			for (const hosted of sessionTerminals(request.sessionId)) close(hosted);
			return { kind: "done" };
	}
}

/** The session's terminal `name`: its id, its number (`2` or tmux's `:2`), or its name. */
function target(sessionId: string, name: string): Hosted {
	const own = sessionTerminals(sessionId);
	const bare = name.startsWith(":") ? name.slice(1) : name;
	const found =
		own.find((hosted) => hosted.info.id === name) ??
		own.find((hosted) => String(hosted.info.index) === bare) ??
		own.find((hosted) => hosted.info.name === bare);
	if (!found) throw new Error(`can't find window: ${name}`);
	return found;
}

/**
 * A terminal the agent opens; its program has started and its command is typed when this returns, or it is gone with
 * the error.
 */
async function openForAgent(request: Extract<HostCall, { op: "open" }>): Promise<TerminalInfo> {
	const running = sessionTerminals(request.sessionId).filter((hosted) => hosted.info.agent && !hosted.info.exited);
	if (running.length >= MAX_AGENT_TERMINALS)
		throw new Error(
			`the agent has ${MAX_AGENT_TERMINALS} terminals running in this session already: close one with kill-window`,
		);
	const { hosted, started } = create(
		{
			sessionId: request.sessionId,
			cwd: request.cwd,
			env: request.env,
			cols: request.cols,
			rows: request.rows,
			agent: true,
			...(request.name ? { name: request.name } : {}),
		},
		DEFAULT_THEME,
	);
	await started;
	const failed = hosted.info.exited?.error;
	if (failed) {
		close(hosted);
		throw new Error(failed);
	}
	if (request.command) {
		// Typed ahead, a shell without a line editor (dash) prints its prompt after the echoed command, so the command's
		// output would start on the prompt's line (`$ hi-there`): type it once the prompt is out.
		await shellReady(hosted);
		if (terminals.get(hosted.info.id) === hosted && !hosted.info.exited)
			input(hosted, new TextEncoder().encode(`${request.command}\r`));
	}
	return hosted.info;
}

/** How long a shell may take to print its first prompt before the agent's command is typed anyway. */
const SHELL_READY_MS = 5000;
/** The pause in output after the shell started printing that says its prompt is out. */
const SHELL_SETTLE_MS = 150;

/** Resolves once the shell printed its first output and paused, exited or closed, or after `SHELL_READY_MS`. */
function shellReady(hosted: Hosted): Promise<void> {
	return new Promise((resolve) => {
		let settle: ReturnType<typeof setTimeout> | undefined;
		const finish = () => {
			clearTimeout(timeout);
			clearTimeout(settle);
			hosted.waiters.delete(waiter);
			resolve();
		};
		const waiter = () => {
			if (terminals.get(hosted.info.id) !== hosted || hosted.info.exited) finish();
			else if (hosted.ring.end > 0) {
				clearTimeout(settle);
				settle = setTimeout(finish, SHELL_SETTLE_MS);
			}
		};
		const timeout = setTimeout(finish, SHELL_READY_MS);
		hosted.waiters.add(waiter);
		waiter();
	});
}

/** Output since `from` (default: the read cursor) as plain text, after the wait; moves the read cursor past it. */
async function read(request: Extract<HostCall, { op: "read" }>, cancelled: Promise<never>): Promise<TerminalRead> {
	const hosted = target(request.sessionId, request.target);
	const from = request.from ?? hosted.cursor;
	const waited = request.wait ? await Promise.race([waitFor(hosted, from, request.wait), cancelled]) : undefined;
	const { bytes, skipped } = hosted.ring.since(from);
	const to = hosted.ring.end;
	hosted.cursor = Math.max(hosted.cursor, to);
	const plain = plainText(new TextDecoder().decode(bytes));
	const truncated = Math.max(0, plain.length - READ_TEXT_LIMIT);
	const open = terminals.get(hosted.info.id) === hosted;
	const screen = open && hosted.vt.alternateScreen() ? capture(hosted.vt, 0, false) : undefined;
	const job = await foreground(hosted);
	return {
		terminal: hosted.info,
		from,
		to,
		text: truncated ? plain.slice(truncated) : plain,
		skipped,
		truncated,
		...(screen === undefined ? {} : { screen }),
		...(waited ? { waited } : {}),
		...(job ? { foreground: job } : {}),
	};
}

/** The name of the job in front of the terminal's shell, while one runs. */
async function foreground(hosted: Hosted): Promise<string | undefined> {
	if (terminals.get(hosted.info.id) !== hosted || !hosted.pty || hosted.info.exited) return undefined;
	const job = await hosted.pty.foreground().catch(() => undefined);
	return job ? (job.name ?? `process ${job.pid}`) : undefined;
}

/**
 * Waits for the terminal: until its output is quiet, matches, or it exits, whichever was asked, or the timeout. It
 * also ends when the program exits or the terminal closes.
 */
function waitFor(hosted: Hosted, from: number, wait: TerminalWait): Promise<NonNullable<TerminalRead["waited"]>> {
	// A bad pattern fails the read before it waits.
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- matching a caller-given regular expression is the feature of a terminal wait
	const pattern = wait.until === "match" ? new RegExp(wait.pattern ?? "", wait.ignoreCase ? "mi" : "m") : undefined;
	return new Promise((resolve) => {
		let quiet: ReturnType<typeof setTimeout> | undefined;
		let check: ReturnType<typeof setTimeout> | undefined;
		const matches = () => {
			const { bytes } = hosted.ring.since(Math.max(from, hosted.ring.end - MATCH_WINDOW));
			return pattern?.test(plainText(new TextDecoder().decode(bytes))) === true;
		};
		const finish = (why: NonNullable<TerminalRead["waited"]>) => {
			clearTimeout(timeout);
			clearTimeout(quiet);
			clearTimeout(check);
			hosted.waiters.delete(waiter);
			resolve(why);
		};
		const waiter = () => {
			if (terminals.get(hosted.info.id) !== hosted) finish(pattern && matches() ? "match" : "closed");
			else if (hosted.info.exited) finish(pattern && matches() ? "match" : "exit");
			else if (wait.until === "quiet") {
				clearTimeout(quiet);
				quiet = setTimeout(() => finish("quiet"), wait.quietMs ?? DEFAULT_QUIET_MS);
			} else if (pattern && check === undefined)
				// Output comes in many small chunks: test once they settled a little.
				check = setTimeout(() => {
					check = undefined;
					if (matches()) finish("match");
				}, 50);
		};
		const timeout = setTimeout(() => finish("timeout"), wait.timeoutMs);
		hosted.waiters.add(waiter);
		if (pattern && matches()) finish("match");
		else waiter();
	});
}
