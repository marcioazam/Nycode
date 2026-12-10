// Regression test for issues/provider-error-body-passthrough
//
// When an endpoint behind a proxy / gateway returns a non-2xx response with a
// body, the provider catch block must surface both the status and the body
// reason rather than collapsing to an opaque status-only message.

import { describe, expect, it, vi } from "vitest";
import { generateImages } from "../../src/images/images.ts";
import type { ImagesContext } from "../../src/types/images-and-classifiers.ts";
import type { ImageModel } from "../../src/types/model-types.ts";

const CHUNK_BYTES = 64 * 1024;
const CHUNK_COUNT = 16;

/** A 1 MiB response body served in 64 KiB pulls; `pulled()` reports the bytes read so far. */
function oversizedBody(status: number): { response: Response; pulled: () => number } {
	let sent = 0;
	const stream = new ReadableStream<Uint8Array>(
		{
			pull(controller) {
				if (sent >= CHUNK_BYTES * CHUNK_COUNT) {
					controller.close();
					return;
				}
				controller.enqueue(new Uint8Array(CHUNK_BYTES).fill(120));
				sent += CHUNK_BYTES;
			},
		},
		{ highWaterMark: 0 },
	);
	return { response: new Response(stream, { status }), pulled: () => sent };
}

describe("provider error body passthrough", () => {
	it("reads an oversized error body only up to the cap (openrouter chat images)", async () => {
		const model: ImageModel<"openrouter-chat-images"> = {
			type: "image",
			id: "google/gemini-2.5-flash-image",
			name: "Gemini 2.5 Flash Image",
			api: "openrouter-chat-images",
			provider: "openrouter",
			baseUrl: "https://openrouter.ai/api/v1",
			input: ["text", "image"],
			output: ["image", "text"],
			cost: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.083333 },
		};
		const body = oversizedBody(500);

		const output = await generateImages(
			model,
			{ input: [{ type: "text", text: "Generate a dog" }] },
			{ apiKey: "test", maxRetries: 0, fetch: vi.fn<typeof fetch>().mockResolvedValue(body.response) },
		);

		expect(output.stopReason).toBe("error");
		expect(output.errorMessage).toContain("500");
		expect(body.pulled()).toBeLessThanOrEqual(512 * 1024);
	});

	it("surfaces the HTTP body reason instead of an opaque status message (openrouter chat images)", async () => {
		const model: ImageModel<"openrouter-chat-images"> = {
			type: "image",
			id: "google/gemini-2.5-flash-image",
			name: "Gemini 2.5 Flash Image",
			api: "openrouter-chat-images",
			provider: "openrouter",
			baseUrl: "https://openrouter.ai/api/v1",
			input: ["text", "image"],
			output: ["image", "text"],
			cost: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.083333 },
		};
		const context: ImagesContext = {
			input: [{ type: "text", text: "Generate a dog" }],
		};

		const output = await generateImages(model, context, {
			apiKey: "test",
			maxRetries: 0,
			fetch: vi.fn<typeof fetch>().mockResolvedValue(
				new Response(JSON.stringify({ error: "blocked by gateway WAF" }), {
					status: 403,
					headers: { "content-type": "application/json" },
				}),
			),
		});

		expect(output.stopReason).toBe("error");
		// The status should be surfaced.
		expect(output.errorMessage).toContain("403");
		// The body reason must not be swallowed.
		expect(output.errorMessage).toContain("blocked by gateway WAF");
		expect(output.errorMessage).not.toBe("403 status code (no body)");
	});
});
