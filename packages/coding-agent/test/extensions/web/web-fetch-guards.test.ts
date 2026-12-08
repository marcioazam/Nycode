// web_fetch guards (ZCode audit finding 24): a URL with embedded credentials is refused before any request, and the
// private-address refusal names the host but not the address it resolved to.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionToolContext, ToolDefinition } from "../../../src/core/extensions/types.ts";
import webExtension from "../../../src/extensions/web/index.ts";

// The test environment sets NYCODE_OFFLINE=1 (vitest.config.ts); the guard tests below need the online path.
beforeEach(() => vi.stubEnv("NYCODE_OFFLINE", ""));
afterEach(() => vi.unstubAllEnvs());

/** The message web_fetch fails with for `url`. */
async function failureOf(url: string): Promise<string> {
	const tools = new Map<string, ToolDefinition>();
	// The extension calls registerTool, getSettings for the central web_fetch timeout, and on for session_start.
	webExtension({
		registerTool: (tool: ToolDefinition) => tools.set(tool.name, tool),
		getSettings: () => ({}),
		on: () => {},
	} as unknown as ExtensionAPI);
	const tool = tools.get("web_fetch");
	if (!tool) throw new Error("web_fetch was not registered");
	// web_fetch reads the context only for its optional prompt step.
	const noContext = undefined as unknown as ExtensionToolContext;
	return tool.execute("call-1", { url }, undefined, undefined, noContext).then(
		() => "",
		(error: Error) => error.message,
	);
}

describe("web_fetch guards", () => {
	it("refuses a URL with embedded credentials without repeating them", async () => {
		const message = await failureOf("https://user:secret@example.com/"); // gitleaks:allow (fake credential the guard must refuse)
		expect(message).toBe("refusing to fetch a URL with embedded credentials (user:pass@)");
		expect(message).not.toContain("secret");
	});

	it("refuses a username-only URL", async () => {
		expect(await failureOf("https://user@example.com/")).toContain("embedded credentials");
	});

	it("refuses a private address without naming the resolved IP", async () => {
		const message = await failureOf("https://localhost/");
		expect(message).toBe("refusing to fetch private/internal address for localhost");
	});

	it("refuses to fetch under NYCODE_OFFLINE, the experimental.webV2 flag off", async () => {
		vi.stubEnv("NYCODE_OFFLINE", "1");
		const tools = new Map<string, ToolDefinition>();
		webExtension({
			registerTool: (tool: ToolDefinition) => tools.set(tool.name, tool),
			getSettings: () => ({}),
			on: () => {},
		} as unknown as ExtensionAPI);
		const tool = tools.get("web_fetch");
		if (!tool) throw new Error("web_fetch was not registered");
		const result = await tool.execute(
			"call-1",
			{ url: "https://example.com/" },
			undefined,
			undefined,
			undefined as unknown as ExtensionToolContext,
		);
		const block = result.content[0];
		expect(block?.type === "text" ? block.text : "").toBe("web_fetch is off: NYCODE_OFFLINE is set.");
	});
});
