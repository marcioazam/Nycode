import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Context, Model } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach } from "vitest";
import { AntigravityAcpConnection } from "../../../src/extensions/antigravity-acp/acp/protocol/connection.ts";
import type { AcpSessionStore } from "../../../src/extensions/antigravity-acp/acp/setup/session-store.ts";
import type { PermissionMode } from "../../../src/extensions/antigravity-acp/config.ts";
import { AntigravityRuntime } from "../../../src/extensions/antigravity-acp/runtime/runtime.ts";
import type { PiEventWriter } from "../../../src/extensions/antigravity-acp/stream/pi-events.ts";

export const fakeAgent = fileURLToPath(new URL("../fixtures/fake-agent.mjs", import.meta.url));
export const model: Model<"antigravity-acp"> = {
	id: "gemini-test",
	name: "Test",
	api: "antigravity-acp",
	provider: "antigravity-acp",
	baseUrl: "",
	reasoning: false,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 1000000,
	maxTokens: 8192,
};
export const tools = [{ name: "echo", description: "Echo", parameters: Type.Object({ text: Type.String() }) }];
export const roots: string[] = [];
export const runtimes: AntigravityRuntime[] = [];
afterEach(async () => {
	await Promise.all(runtimes.splice(0).map((runtime) => runtime.close()));
	for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

export function setup(
	scenario?: string,
	mode: PermissionMode = "yolo",
	store?: AcpSessionStore,
	runtimeOptions?: {
		maxBindings?: number;
		idleMs?: number;
		modeIds?: string[];
		restoredModeIds?: string[];
		emitModeUpdates?: boolean;
	},
) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "acp-runtime-safety-"));
	roots.push(root);
	const log = path.join(root, "calls.jsonl");
	fs.writeFileSync(log, "");
	const connections: AntigravityAcpConnection[] = [];
	const runtime = new AntigravityRuntime(
		(options) => {
			const connection = new AntigravityAcpConnection({
				...options,
				command: process.execPath,
				args: [fakeAgent, ...(scenario ? [scenario] : [])],
				env: {
					...options.env,
					FAKE_AGENT_LOG_FILE: log,
					FAKE_AGENT_MODE_IDS: runtimeOptions?.modeIds?.join(","),
					FAKE_AGENT_RESTORED_MODE_IDS: runtimeOptions?.restoredModeIds?.join(","),
					...(runtimeOptions?.emitModeUpdates ? { FAKE_AGENT_EMIT_MODE_UPDATES: "1" } : {}),
				},
			});
			connections.push(connection);
			return connection;
		},
		mode,
		store,
		runtimeOptions,
	);
	runtimes.push(runtime);
	const entries = () =>
		fs
			.readFileSync(log, "utf8")
			.split("\n")
			.filter(Boolean)
			.map(
				(line) =>
					JSON.parse(line) as {
						method: string;
						prompt?: unknown;
						mode?: string;
						params?: { _meta?: { antigravity?: { systemPrompt?: { append?: string } } } };
					},
			);
	return { root, runtime, connections, entries };
}
export async function drain(writer: PiEventWriter) {
	for await (const _event of writer.stream) void _event;
	return writer.message;
}
export function turn(runtime: AntigravityRuntime, messages: Context["messages"], sessionId = "safety") {
	return drain(runtime.stream(model, { messages }, { sessionId, apiKey: "test-key" }));
}
// The full harness sends Pi's instructions once, as session metadata, instead of inside each prompt.
export const sessionInstructions = (
	entries: Array<{ method: string; params?: { _meta?: { antigravity?: { systemPrompt?: { append?: string } } } } }>,
) =>
	entries
		.filter((entry) => entry.method === "session/new")
		.map((entry) => entry.params?._meta?.antigravity?.systemPrompt?.append ?? "");
export const user = (content: string, timestamp = 1): Context["messages"][number] => ({
	role: "user",
	content,
	timestamp,
});
