/**
 * Debugger tool over the Debug Adapter Protocol (audit finding 23), opt-in with `NYCODE_DAP=1`.
 * The `debug` tool is `deferred`: it costs no tokens until `tool_search` loads it. Adapters come
 * from built-in defaults (debugpy, lldb-dap) and the user's `<agent dir>/dap.json`, never from the
 * project, so an untrusted repository cannot choose what runs. One debug session at a time.
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Type } from "typebox";
import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { stringEnum } from "../_shared/model/string-enum.ts";
import { DapClient } from "./client.ts";

/** How to start one debug adapter, plus fields merged into every `launch` request. */
export interface AdapterConfig {
	command: string;
	args: string[];
	launch?: Record<string, unknown>;
}

const DEFAULT_ADAPTERS: Record<string, AdapterConfig> = {
	python: { command: "python3", args: ["-m", "debugpy.adapter"], launch: { justMyCode: true } },
	lldb: { command: "lldb-dap", args: [] },
};

/** Built-in adapters overridden or extended by `<agentDir>/dap.json` (`{"adapters": {name: config}}`). */
export function loadAdapters(agentDir: string): Record<string, AdapterConfig> {
	const path = join(agentDir, "dap.json");
	if (!existsSync(path)) return DEFAULT_ADAPTERS;
	const parsed = JSON.parse(readFileSync(path, "utf8")) as { adapters?: Record<string, Partial<AdapterConfig>> };
	const adapters = { ...DEFAULT_ADAPTERS };
	// User config is a trust boundary of its own: keep only well-formed entries.
	for (const [name, entry] of Object.entries(parsed.adapters ?? {})) {
		if (typeof entry?.command !== "string") continue;
		adapters[name] = {
			command: entry.command,
			args: Array.isArray(entry.args) ? entry.args.map(String) : [],
			launch: entry.launch && typeof entry.launch === "object" ? entry.launch : undefined,
		};
	}
	return adapters;
}

const ACTIONS = [
	"launch",
	"set_breakpoints",
	"continue",
	"next",
	"step_in",
	"step_out",
	"stack",
	"variables",
	"evaluate",
	"stop",
] as const;
type Action = (typeof ACTIONS)[number];

/** Time to wait for the program to stop after launch or a step before reporting it as running. */
const STOP_WAIT_MS = 10_000;

export default function dapExtension(
	nycode: ExtensionAPI,
	env: Record<string, string | undefined> = process.env,
	agentDir: () => string = getAgentDir,
): void {
	if (env.NYCODE_DAP !== "1") return;
	let session: { client: DapClient; threadId: number } | undefined;

	const stopSession = () => {
		session?.client.kill();
		session = undefined;
	};
	nycode.on("session_shutdown", () => {
		stopSession();
		return undefined;
	});

	nycode.registerTool({
		name: "debug",
		label: "debug",
		description:
			"Debug a program through a Debug Adapter Protocol adapter. Actions: launch {adapter, program, args?, cwd?, stopOnEntry?, breakpoints?}, set_breakpoints {path, lines}, continue, next, step_in, step_out, stack, variables {frameId?}, evaluate {expression, frameId?}, stop. One session at a time. Prefer a failing test when it can show the bug.",
		parameters: Type.Object(
			{
				action: stringEnum(ACTIONS),
				adapter: Type.Optional(Type.String({ description: "Adapter name (python, lldb, or one from dap.json)" })),
				program: Type.Optional(Type.String({ description: "Program to debug" })),
				args: Type.Optional(Type.Array(Type.String())),
				cwd: Type.Optional(Type.String()),
				stopOnEntry: Type.Optional(Type.Boolean()),
				breakpoints: Type.Optional(
					Type.Array(Type.Object({ path: Type.String(), lines: Type.Array(Type.Integer()) }), {
						description: "Breakpoints set before the program starts",
					}),
				),
				path: Type.Optional(Type.String()),
				lines: Type.Optional(Type.Array(Type.Integer())),
				expression: Type.Optional(Type.String()),
				frameId: Type.Optional(Type.Integer()),
			},
			{ additionalProperties: false },
		),
		exposure: "deferred",
		executionMode: "sequential",
		annotations: { destructiveHint: true, openWorldHint: false },
		async execute(_id, params, _signal, _onUpdate, ctx) {
			const text = await run(params.action as Action, params, ctx.cwd);
			return { content: [{ type: "text", text }], details: undefined };
		},
	});

	async function run(action: Action, params: Record<string, unknown>, cwd: string): Promise<string> {
		if (action === "launch") return launch(params, cwd);
		if (!session) return "No debug session: use action launch first.";
		const { client, threadId } = session;
		switch (action) {
			case "set_breakpoints": {
				const path = resolve(cwd, String(params.path ?? ""));
				const lines = (params.lines as number[] | undefined) ?? [];
				const body = (await client.request("setBreakpoints", {
					source: { path },
					breakpoints: lines.map((line) => ({ line })),
				})) as { breakpoints?: Array<{ verified?: boolean; line?: number }> };
				return (body.breakpoints ?? [])
					.map((b) => `line ${b.line ?? "?"}: ${b.verified ? "set" : "pending"}`)
					.join("\n");
			}
			case "continue":
			case "next":
			case "step_in":
			case "step_out": {
				const command = { continue: "continue", next: "next", step_in: "stepIn", step_out: "stepOut" }[action];
				await client.request(command, { threadId });
				return await describeStop(client);
			}
			case "stack":
				return await stackText(client, threadId);
			case "variables":
				return await variablesText(
					client,
					(params.frameId as number | undefined) ?? (await topFrame(client, threadId)),
				);
			case "evaluate": {
				const frameId = (params.frameId as number | undefined) ?? (await topFrame(client, threadId));
				const body = (await client.request("evaluate", {
					expression: String(params.expression ?? ""),
					frameId,
					context: "repl",
				})) as { result?: string; type?: string };
				return `${body.result ?? ""}${body.type ? ` (${body.type})` : ""}`;
			}
			case "stop":
				await client.request("disconnect", { terminateDebuggee: true }, 5_000).catch(() => undefined);
				stopSession();
				return "Debug session stopped.";
		}
	}

	async function launch(params: Record<string, unknown>, cwd: string): Promise<string> {
		const name = String(params.adapter ?? "");
		const adapter = loadAdapters(agentDir())[name];
		if (!adapter) return `Unknown adapter "${name}". Known: ${Object.keys(loadAdapters(agentDir())).join(", ")}.`;
		stopSession();
		const runCwd = resolve(cwd, String(params.cwd ?? "."));
		const client = new DapClient(adapter.command, adapter.args, runCwd);
		try {
			await client.request("initialize", {
				clientID: "nycode",
				adapterID: name,
				linesStartAt1: true,
				columnsStartAt1: true,
				pathFormat: "path",
			});
			// Some adapters answer launch only after configurationDone, so its response is awaited last.
			const launched = client.request("launch", {
				...adapter.launch,
				program: resolve(runCwd, String(params.program ?? "")),
				args: params.args ?? [],
				cwd: runCwd,
				stopOnEntry: params.stopOnEntry === true,
			});
			launched.catch(() => undefined);
			await client.waitForEvent(["initialized"], STOP_WAIT_MS);
			for (const bp of (params.breakpoints as Array<{ path: string; lines: number[] }> | undefined) ?? []) {
				await client.request("setBreakpoints", {
					source: { path: resolve(runCwd, bp.path) },
					breakpoints: bp.lines.map((line) => ({ line })),
				});
			}
			await client.request("configurationDone").catch(() => undefined);
			await launched;
			const threads = (await client.request("threads")) as { threads?: Array<{ id: number }> };
			session = { client, threadId: threads.threads?.[0]?.id ?? 1 };
			return await describeStop(client);
		} catch (error) {
			client.kill();
			return `Launch failed: ${(error as Error).message}`;
		}
	}

	async function describeStop(client: DapClient): Promise<string> {
		const event = await client.waitForEvent(["stopped", "terminated", "exited"], STOP_WAIT_MS);
		const output = client.takeOutput();
		const printed = output ? `\nProgram output:\n${output.slice(-2000)}` : "";
		if (!event) return `Program is running (no stop within ${STOP_WAIT_MS / 1000} s).${printed}`;
		if (event.event !== "stopped") {
			stopSession();
			return `Program ${event.event}${event.body?.exitCode !== undefined ? ` with code ${event.body.exitCode}` : ""}.${printed}`;
		}
		const threadId = Number(event.body?.threadId ?? session?.threadId ?? 1);
		if (session) session.threadId = threadId;
		return `Stopped (${String(event.body?.reason ?? "unknown")}).\n${await stackText(client, threadId, 5)}${printed}`;
	}
}

type Frame = { id: number; name: string; line: number; source?: { path?: string } };

async function stackText(client: DapClient, threadId: number, levels = 20): Promise<string> {
	const body = (await client.request("stackTrace", { threadId, levels })) as { stackFrames?: Frame[] };
	return (body.stackFrames ?? []).map((f) => `#${f.id} ${f.name} at ${f.source?.path ?? "?"}:${f.line}`).join("\n");
}

async function topFrame(client: DapClient, threadId: number): Promise<number> {
	const body = (await client.request("stackTrace", { threadId, levels: 1 })) as { stackFrames?: Frame[] };
	const frame = body.stackFrames?.[0];
	if (!frame) throw new Error("no stack frame: the program is not stopped");
	return frame.id;
}

async function variablesText(client: DapClient, frameId: number): Promise<string> {
	const scopes = (await client.request("scopes", { frameId })) as {
		scopes?: Array<{ name: string; variablesReference: number; expensive?: boolean }>;
	};
	const sections: string[] = [];
	for (const scope of (scopes.scopes ?? []).filter((s) => !s.expensive)) {
		const body = (await client.request("variables", { variablesReference: scope.variablesReference })) as {
			variables?: Array<{ name: string; value: string; type?: string }>;
		};
		const vars = (body.variables ?? [])
			.slice(0, 50)
			.map((v) => `  ${v.name} = ${v.value}${v.type ? ` (${v.type})` : ""}`);
		sections.push(`${scope.name}:\n${vars.join("\n")}`);
	}
	return sections.join("\n");
}
