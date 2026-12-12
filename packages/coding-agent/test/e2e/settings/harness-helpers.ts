// Shared pieces of harness.e2e.test.ts: request readers, an inline MCP server with a slow and a read-only tool, and a fake
// player executable that logs its arguments.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { NODE_BIN } from "../integrations/fixtures/helpers.ts";
import { type RecordedRequest, toolResults } from "../support/fake-llm.ts";
import { SAFE_PATH, type Sandbox } from "../support/sandbox.ts";

/** The newest agent request: it exists once the run reached the model. */
export function last(requests: RecordedRequest[]): RecordedRequest {
	const request = requests.at(-1);
	if (!request) throw new Error("the model got no request");
	return request;
}

/** The tool results of the last request, joined. */
export function lastResults(requests: RecordedRequest[]): string {
	return toolResults(last(requests)).join("\n");
}

/** A stdio MCP server like integrations/fixtures/mcp-server.mjs plus a slow tool and a read-only one (written into the sandbox). */
const MCP_SERVER = `
import { createInterface } from "node:readline";
const SLOW_MS = 2500;
const TOOLS = [
	{ name: "echo", description: "Echoes the text", inputSchema: { type: "object", properties: { text: { type: "string" } } } },
	{ name: "peek", description: "Read-only probe", annotations: { readOnlyHint: true }, inputSchema: { type: "object", properties: {} } },
	{ name: "slow", description: "Answers after a delay", inputSchema: { type: "object", properties: {} } },
];
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\\n");
const text = (t) => ({ content: [{ type: "text", text: t }] });
createInterface({ input: process.stdin }).on("line", (line) => {
	const r = JSON.parse(line);
	if (r.id === undefined) return;
	if (r.method === "initialize") return send({ id: r.id, result: { protocolVersion: r.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "slow-fixture", version: "1.0.0" } } });
	if (r.method === "tools/list") return send({ id: r.id, result: { tools: TOOLS } });
	if (r.method !== "tools/call") return send({ id: r.id, error: { code: -32601, message: "no method" } });
	const name = r.params.name;
	if (name === "slow") return void setTimeout(() => send({ id: r.id, result: text("MCP-SLOW-DONE") }), SLOW_MS);
	send({ id: r.id, result: text(name === "peek" ? "MCP-PEEK" : "MCP-ECHO:" + String(r.params.arguments?.text)) });
});
`;

/** Declares the inline server as `fx` (direct tools) in an mcp.json at `file` (default: the agent dir's). */
export function declareSlowMcp(box: Sandbox, config: Record<string, unknown> = {}, file = "mcp.json"): string {
	const script = box.write("slow-mcp.mjs", MCP_SERVER);
	const body = JSON.stringify({
		mcpServers: { fx: { command: NODE_BIN, args: [script], exposure: "direct", ...config } },
	});
	return file.startsWith("/") ? writeAt(file, body) : box.writeAgent(file, body);
}

/** Writes `body` at the absolute `path` (parents created). */
export function writeAt(path: string, body: string): string {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, body);
	return path;
}

/** An executable named `name` in a sandbox bin dir that appends its arguments to `log`; returns the env that finds it. */
export function fakePlayer(box: Sandbox, name: string, log: string): Record<string, string> {
	const bin = join(box.root, "bin");
	const path = box.write(join("..", "bin", name), `#!/bin/sh\necho "$@" >> '${log}'\n`);
	chmodSync(path, 0o755);
	return { PATH: `${bin}:${SAFE_PATH}` };
}

export const played = (log: string): string[] =>
	existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
