import { describe, expect, it } from "vitest";
import { MAX_DECODED_IMAGE_PIXELS, processImage } from "../../src/image/image-process.ts";
import { normalizeToolResultImages } from "../../src/image/tool-result-images.ts";

/** A PNG signature and IHDR chunk declaring `width` x `height`, with no pixel data: a decompression-bomb header. */
function pngHeader(width: number, height: number): Buffer {
	const buffer = Buffer.alloc(33);
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
	buffer.writeUInt32BE(13, 8);
	buffer.write("IHDR", 12, "ascii");
	buffer.writeUInt32BE(width, 16);
	buffer.writeUInt32BE(height, 20);
	buffer[24] = 8;
	buffer[25] = 6;
	return buffer;
}

describe("decode pixel limit", () => {
	it("refuses an image whose header exceeds the pixel limit before decoding it", async () => {
		const result = await processImage(pngHeader(30_000, 30_000), "image/png");
		expect(result).toEqual({
			ok: false,
			reason: "pixel-limit",
			message: "[Image omitted: 30000x30000 exceeds the 100,000,000 pixel decode limit.]",
		});
	});

	it("does not apply the limit to an image at the limit", async () => {
		const side = Math.floor(Math.sqrt(MAX_DECODED_IMAGE_PIXELS));
		const result = await processImage(pngHeader(side, side), "image/png", { autoResizeImages: false });
		expect(result.ok).toBe(true);
	});

	it("replaces a bomb returned by a tool with a text note instead of passing it on", async () => {
		const data = pngHeader(40_000, 40_000).toString("base64");
		const out = await normalizeToolResultImages([
			{ type: "text", text: "screenshot" },
			{ type: "image", data, mimeType: "image/png" },
		]);
		expect(out).toEqual([
			{ type: "text", text: "screenshot" },
			{ type: "text", text: "[Image omitted: 40000x40000 exceeds the 100,000,000 pixel decode limit.]" },
		]);
	});
});
