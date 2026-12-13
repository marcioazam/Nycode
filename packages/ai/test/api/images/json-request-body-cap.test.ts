import { describe, expect, it, vi } from "vitest";
import { MAX_JSON_RESPONSE_BYTES, postJsonRequest } from "../../../src/api/json-request.ts";
import type { ImageModel } from "../../../src/types/model-types.ts";

const model: ImageModel<"nycode-image"> = {
	type: "image",
	id: "m",
	name: "M",
	api: "nycode-image",
	provider: "radius",
	baseUrl: "https://radius.example/v1",
	input: ["text"],
	output: ["image"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

function post(response: Response) {
	const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
	const result = postJsonRequest(
		"Test",
		new URL("https://radius.example/v1/x"),
		model,
		{},
		{
			apiKey: "key",
			fetch: fetchMock,
			maxRetries: 0,
		},
	);
	return { result, fetchMock };
}

/** A body of `MAX_JSON_RESPONSE_BYTES + 1` bytes without a content-length, served from one reused 1 MiB chunk. */
function oversizedStream(): { response: Response; pulled: () => number } {
	const chunk = new Uint8Array(1024 * 1024).fill(32);
	let sent = 0;
	const stream = new ReadableStream<Uint8Array>(
		{
			pull(controller) {
				if (sent > MAX_JSON_RESPONSE_BYTES) {
					controller.close();
					return;
				}
				controller.enqueue(chunk);
				sent += chunk.byteLength;
			},
		},
		{ highWaterMark: 0 },
	);
	return { response: new Response(stream, { status: 200 }), pulled: () => sent };
}

describe("postJsonRequest success body cap", () => {
	it("is 64 MiB", () => {
		expect(MAX_JSON_RESPONSE_BYTES).toBe(67_108_864);
	});

	it("parses a body under the cap", async () => {
		const { result } = post(new Response(JSON.stringify({ ok: true })));
		await expect(result).resolves.toEqual({ ok: true });
	});

	it("parses a body whose declared length is exactly the cap", async () => {
		const { result } = post(
			new Response(JSON.stringify({ ok: true }), { headers: { "content-length": String(MAX_JSON_RESPONSE_BYTES) } }),
		);
		await expect(result).resolves.toEqual({ ok: true });
	});

	it("fails on a declared length above the cap without reading the body", async () => {
		const { result } = post(
			new Response("{}", { headers: { "content-length": String(MAX_JSON_RESPONSE_BYTES + 1) } }),
		);
		await expect(result).rejects.toThrow(/exceeded maximum allowed size of 67108864 bytes/);
	});

	it("fails on a streamed body above the cap and stops reading", async () => {
		const body = oversizedStream();
		const { result } = post(body.response);
		await expect(result).rejects.toThrow(/exceeded maximum allowed size of 67108864 bytes/);
		expect(body.pulled()).toBeLessThanOrEqual(MAX_JSON_RESPONSE_BYTES + 2 * 1024 * 1024);
	});
});
