import { afterEach, describe, expect, it, vi } from "vitest";
import { StreamableHttpTransport } from "../../../src/index.ts";
import { closeServers, readBody, startServer } from "../../http-test-server.ts";

afterEach(closeServers);

describe("StreamableHttpTransport reconnect delay", () => {
	// Node fires a timer above 2^31-1 ms after 1 ms, so such an SSE `retry` turned into a reconnect loop.
	it("waits before reconnecting when the server's retry exceeds the timer limit", async () => {
		const { url, requests } = await startServer(async (request, response, recorded) => {
			recorded.push({ method: request.method ?? "", headers: request.headers });
			if (request.method === "GET") {
				response.writeHead(200, { "content-type": "text/event-stream" });
				response.end("id: 1\nretry: 3000000000\ndata:\n\n");
				return;
			}
			await readBody(request);
			response.statusCode = 202;
			response.end();
		});
		const transport = new StreamableHttpTransport({ url });
		await transport.start();
		// The server-to-client GET stream opens once the session is initialized.
		await transport.send({ jsonrpc: "2.0", method: "notifications/initialized" });
		const gets = () => requests.filter((entry) => entry.method === "GET").length;
		await vi.waitFor(() => expect(gets()).toBeGreaterThan(0));
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(gets()).toBe(1);
		await transport.close();
	});
});
