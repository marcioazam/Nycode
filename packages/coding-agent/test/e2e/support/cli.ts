// Runs the built Nycode CLI as a child process: one-shot runs (print, json, subcommands) and long-lived processes
// (rpc, acp) with an LF-only JSONL reader (Node's readline also splits on U+2028/U+2029, which JSON strings may hold).
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Sandbox } from "./sandbox.ts";

/** The CLI under test: NYCODE_E2E_CLI, else the bundle `npm run build` writes. A missing CLI fails, never skips. */
export function resolveCli(): string {
	const path = process.env.NYCODE_E2E_CLI ?? fileURLToPath(new URL("../../../dist/bundle/cli.js", import.meta.url));
	if (!existsSync(path))
		throw new Error(`E2E needs the built CLI at ${path}: run npm run build (or set NYCODE_E2E_CLI)`);
	return realpathSync(path);
}

export const CLI = resolveCli();
export const NODE = process.execPath;

/**
 * The time limits here only stop a hang and prove nothing. On a loaded machine a CLI gets a fraction of a CPU, so each
 * limit that a caller gives is multiplied by this.
 */
const PATIENCE = 3;

export interface CliResult {
	code: number | null;
	signal: NodeJS.Signals | null;
	stdout: string;
	stderr: string;
	ms: number;
}

export interface RunOptions {
	/** Written to stdin, which is then closed (stdin is always closed, so print mode never waits on it). */
	input?: string;
	env?: Record<string, string> | undefined;
	cwd?: string;
	timeoutMs?: number;
	/** A command prefix run before node (for example `["taskset", "-c", "0"]`). */
	wrapper?: string[];
}

const tail = (text: string, lines = 30): string => text.split("\n").slice(-lines).join("\n");

/** Runs `node <cli> ...args` to completion; rejects on timeout with the output tails. */
export function runCli(sandbox: Sandbox, args: string[], options: RunOptions = {}): Promise<CliResult> {
	const started = Date.now();
	const [command = NODE, ...prefix] = options.wrapper ? [...options.wrapper, NODE] : [NODE];
	const child = spawn(command, [...prefix, CLI, ...args], {
		cwd: options.cwd ?? sandbox.work,
		env: sandbox.env(options.env),
		stdio: ["pipe", "pipe", "pipe"],
	});
	let stdout = "";
	let stderr = "";
	child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
		stdout += chunk;
	});
	child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
		stderr += chunk;
	});
	child.stdin.on("error", () => {}); // a CLI that exits before reading stdin closes the pipe; the exit code decides
	child.stdin.end(options.input ?? "");
	const timeoutMs = (options.timeoutMs ?? 60_000) * PATIENCE;
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			child.kill("SIGKILL");
			reject(
				new Error(
					`CLI timed out after ${timeoutMs} ms: ${args.join(" ")}\n--- stdout\n${tail(stdout)}\n--- stderr\n${tail(stderr)}`,
				),
			);
		}, timeoutMs);
		child.on("error", (error) => {
			clearTimeout(timer);
			reject(error);
		});
		child.on("close", (code, signal) => {
			clearTimeout(timer);
			resolve({ code, signal, stdout, stderr, ms: Date.now() - started });
		});
	});
}

/** Polls `probe` until it returns a truthy value; a condition wait with a deadline, never a fixed sleep. */
export async function waitFor<T>(
	what: string,
	probe: () => T | undefined | null | false,
	limitMs = 20_000,
	describe?: () => string,
): Promise<T> {
	const timeoutMs = limitMs * PATIENCE;
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const value = probe();
		if (value) return value;
		if (Date.now() > deadline) {
			throw new Error(`timeout after ${timeoutMs} ms waiting for ${what}${describe ? `\n${describe()}` : ""}`);
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
}

/** Parses JSONL text: every non-empty line must be one JSON object. */
export function jsonLines(text: string): Record<string, unknown>[] {
	return text
		.split("\n")
		.map((line) => line.replace(/\r$/, ""))
		.filter((line) => line.trim() !== "")
		.map((line, index) => {
			const value: unknown = JSON.parse(line);
			if (typeof value !== "object" || value === null || Array.isArray(value)) {
				throw new Error(`JSONL line ${index + 1} is not an object: ${line.slice(0, 200)}`);
			}
			return value as Record<string, unknown>;
		});
}

/** Concatenated `text_delta` deltas of `message_update` records (JSON and RPC event streams). */
export function streamedText(records: readonly Record<string, unknown>[]): string {
	let text = "";
	for (const record of records) {
		if (record.type !== "message_update") continue;
		const event = record.assistantMessageEvent;
		if (typeof event !== "object" || event === null) continue;
		const { type, delta } = event as { type?: unknown; delta?: unknown };
		if (type === "text_delta" && typeof delta === "string") text += delta;
	}
	return text;
}

export interface CliProcess {
	readonly child: ChildProcess;
	/** Every complete stdout record so far, parsed. */
	readonly records: Record<string, unknown>[];
	stderr(): string;
	/** Writes one JSON record and a LF to stdin. */
	send(record: Record<string, unknown>): void;
	/** Resolves with the first record (already received or future) matching `match`, from index `from` on. */
	waitForRecord(
		what: string,
		match: (record: Record<string, unknown>) => boolean,
		timeoutMs?: number,
		from?: number,
	): Promise<Record<string, unknown>>;
	/** Closes stdin and resolves with the exit status; SIGKILL after `timeoutMs`. */
	close(timeoutMs?: number): Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

/** Starts a long-lived CLI (rpc, acp) whose stdout is JSONL. */
export function spawnCli(sandbox: Sandbox, args: string[], options: Omit<RunOptions, "input"> = {}): CliProcess {
	const child = spawn(NODE, [CLI, ...args], {
		cwd: options.cwd ?? sandbox.work,
		env: sandbox.env(options.env),
		stdio: ["pipe", "pipe", "pipe"],
	});
	const records: Record<string, unknown>[] = [];
	let pending = "";
	let stderr = "";
	let exit: { code: number | null; signal: NodeJS.Signals | null } | undefined;
	child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
		pending += chunk;
		for (let newline = pending.indexOf("\n"); newline >= 0; newline = pending.indexOf("\n")) {
			const line = pending.slice(0, newline).replace(/\r$/, "");
			pending = pending.slice(newline + 1);
			if (line.trim() !== "") records.push(jsonLines(line)[0] as Record<string, unknown>);
		}
	});
	child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
		stderr += chunk;
	});
	child.stdin?.on("error", () => {});
	const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
		child.on("close", (code, signal) => {
			exit = { code, signal };
			resolve(exit);
		});
	});
	const describe = (): string =>
		`--- last records\n${records
			.slice(-8)
			.map((r) => JSON.stringify(r).slice(0, 400))
			.join("\n")}\n--- stderr\n${tail(stderr)}`;
	return {
		child,
		records,
		stderr: () => stderr,
		send: (record) => void child.stdin?.write(`${JSON.stringify(record)}\n`),
		waitForRecord: (what, match, timeoutMs = 30_000, from = 0) =>
			waitFor(
				what,
				() => {
					if (exit) throw new Error(`CLI exited (${exit.code ?? exit.signal}) before ${what}\n${describe()}`);
					return records.slice(from).find(match);
				},
				timeoutMs,
				describe,
			),
		close: async (timeoutMs = 15_000) => {
			child.stdin?.end();
			const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs * PATIENCE);
			const status = await exited;
			clearTimeout(timer);
			return status;
		},
	};
}
