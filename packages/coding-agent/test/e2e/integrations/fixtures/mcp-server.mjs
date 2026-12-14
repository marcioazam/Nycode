// A minimal stdio MCP server for the E2E suite: newline-delimited JSON-RPC, two tools, no dependencies.
import { createInterface } from "node:readline";

const TOOLS = [
	{
		name: "echo",
		description: "Echoes the text back, uppercased, with a marker",
		inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
	},
	{
		name: "boom",
		description: "Always fails with a tool error",
		inputSchema: { type: "object", properties: {} },
	},
];

const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

function callTool(name, args) {
	if (name === "echo") return { content: [{ type: "text", text: `MCP-ECHO:${String(args.text).toUpperCase()}` }] };
	if (name === "boom") return { isError: true, content: [{ type: "text", text: "MCP-BOOM-FAILED" }] };
	return undefined;
}

createInterface({ input: process.stdin }).on("line", (line) => {
	const request = JSON.parse(line);
	if (request.id === undefined) return; // notifications need no answer
	switch (request.method) {
		case "initialize":
			send({
				id: request.id,
				result: {
					protocolVersion: request.params.protocolVersion,
					capabilities: { tools: {} },
					serverInfo: { name: "e2e-fixture", version: "1.0.0" },
					instructions: "E2E fixture server with echo and boom.",
				},
			});
			break;
		case "tools/list":
			send({ id: request.id, result: { tools: TOOLS } });
			break;
		case "tools/call": {
			const result = callTool(request.params.name, request.params.arguments ?? {});
			if (result) send({ id: request.id, result });
			else send({ id: request.id, error: { code: -32602, message: `unknown tool ${request.params.name}` } });
			break;
		}
		default:
			send({ id: request.id, error: { code: -32601, message: `no method ${request.method}` } });
	}
});
