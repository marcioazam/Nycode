import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
import { createCodemodeExtension } from "../../src/extensions/codemode/index.ts";
import { createHarness } from "../suite/harness.ts";

type TestHarness = Awaited<ReturnType<typeof createHarness>>;

// Valid 1x1 transparent PNG
const TINY_PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("codemode image payload hoisting (Achado 16)", () => {
	const harnesses: TestHarness[] = [];

	afterEach(async () => {
		while (harnesses.length > 0) {
			harnesses.pop()?.cleanup();
		}
	});

	it("keeps image base64 out of QuickJS heap, hands an opaque image_ref handle, and attaches the image to final tool result", async () => {
		const harness = await createHarness({
			initialActiveToolNames: ["codemode", "read"],
			extensionFactories: [createCodemodeExtension()],
		});
		harnesses.push(harness);
		writeFileSync(join(harness.tempDir, "pixel.png"), Buffer.from(TINY_PNG_BASE64, "base64"));

		harness.setResponses([
			fauxAssistantMessage(
				[
					fauxToolCall("codemode", {
						code: `
							const ref = await tools.read({ path: "pixel.png" });
							// Verify no base64 leaked into the QuickJS sandbox heap
							return {
								kind: ref.kind,
								hasRefId: typeof ref.refId === "string" && ref.refId.length > 0,
								mimeType: ref.mimeType,
								bytes: ref.bytes,
								hasDataField: "data" in ref,
							};
						`,
					}),
				],
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage("done"),
		]);

		await harness.session.prompt("inspect pixel.png");

		const toolResult = harness.session.messages.find((m) => m.role === "toolResult");
		expect(toolResult?.role).toBe("toolResult");
		if (toolResult?.role !== "toolResult") return;
		expect(toolResult.isError).toBe(false);

		const textPart = toolResult.content
			.filter((b) => b.type === "text")
			.map((b) => b.text)
			.join("\n");
		expect(textPart).toContain('"kind":"image_ref"');
		expect(textPart).toContain('"hasRefId":true');
		expect(textPart).toContain('"mimeType":"image/png"');
		expect(textPart).toContain('"hasDataField":false');

		// ImageContent was hoisted and attached to the final codemode tool result automatically
		const imageBlock = toolResult.content.find((b) => b.type === "image");
		expect(imageBlock).toEqual({
			type: "image",
			data: TINY_PNG_BASE64,
			mimeType: "image/png",
		});
	});

	it("supports explicit image(ref) without duplicating the hoisted image block", async () => {
		const harness = await createHarness({
			initialActiveToolNames: ["codemode", "read"],
			extensionFactories: [createCodemodeExtension()],
		});
		harnesses.push(harness);
		writeFileSync(join(harness.tempDir, "pixel.png"), Buffer.from(TINY_PNG_BASE64, "base64"));

		harness.setResponses([
			fauxAssistantMessage(
				[
					fauxToolCall("codemode", {
						code: `
							const ref = await tools.read({ path: "pixel.png" });
							image(ref);
							text("shown");
						`,
					}),
				],
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage("done"),
		]);

		await harness.session.prompt("show pixel.png");

		const toolResult = harness.session.messages.find((m) => m.role === "toolResult");
		expect(toolResult?.role).toBe("toolResult");
		if (toolResult?.role !== "toolResult") return;
		expect(toolResult.isError).toBe(false);
		const images = toolResult.content.filter((b) => b.type === "image");
		expect(images).toHaveLength(1);
		expect(images[0]).toEqual({
			type: "image",
			data: TINY_PNG_BASE64,
			mimeType: "image/png",
		});
	});
});
