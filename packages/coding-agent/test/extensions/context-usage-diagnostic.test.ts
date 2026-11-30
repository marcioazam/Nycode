import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionCommandContext } from "../../src/core/extensions/types.ts";
import {
	calculateMapScale,
	computeContextBreakdown,
	renderUsageBarMap,
} from "../../src/extensions/context-usage/breakdown.ts";
import contextUsageExtension, { formatContextUsage } from "../../src/extensions/context-usage/index.ts";
import { PayloadGuard, sanitizeForObservation } from "../../src/extensions/context-usage/payload-guard.ts";

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("context-usage breakdown and Window/Fit bar map", () => {
	it("categorizes system base, project docs, skills, tools/MCP, conversation, tool results, and images", () => {
		const systemPrompt = [
			"You are a coding assistant.",
			"# Project rules (AGENTS.md)",
			"Follow strict TypeScript rules.".repeat(20),
			"<available_skills>",
			"skill-a: handles builds".repeat(15),
			"</available_skills>",
		].join("\n");

		const breakdown = computeContextBreakdown({
			systemPrompt,
			tools: [
				{ name: "read", description: "Read file", parameters: { type: "object" } },
				{ name: "mcp__docs__search", description: "Search docs", parameters: { type: "object" }, source: "mcp" },
			],
			messages: [
				{ role: "user", content: "Explain this architecture" },
				{
					role: "assistant",
					content: [
						{ type: "text", text: "Here is the overview." },
						{ type: "image", data: "A".repeat(20000), mimeType: "image/png" },
					],
				},
				{ role: "toolResult", content: [{ type: "text", text: "log output ".repeat(50) }] },
			],
			contextWindow: 200_000,
		});

		const byId = Object.fromEntries(breakdown.categories.map((c) => [c.id, c]));
		expect(byId["system-base"].tokens).toBeGreaterThan(0);
		expect(byId["project-docs"].tokens).toBeGreaterThan(0);
		expect(byId.skills.tokens).toBeGreaterThan(0);
		expect(byId["tools-schemas"].tokens).toBeGreaterThan(0);
		expect(byId["messages-conversation"].tokens).toBeGreaterThan(0);
		expect(byId["tool-results"].tokens).toBeGreaterThan(0);
		expect(byId.images.tokens).toBe(1000);
		expect(breakdown.builtinToolCount).toBe(1);
		expect(breakdown.mcpToolCount).toBe(1);
		expect(breakdown.imageCount).toBe(1);
	});

	it("computes Window and Fit scales with 10k floor and 115% zoom", () => {
		expect(calculateMapScale(2_000, 200_000, "window")).toBe(200_000);
		expect(calculateMapScale(2_000, 200_000, "fit")).toBe(10_000);
		expect(calculateMapScale(50_000, 200_000, "fit")).toBe(57_500);
		expect(calculateMapScale(195_000, 200_000, "fit")).toBe(200_000);

		const breakdown = computeContextBreakdown({
			systemPrompt: "Base prompt",
			tools: [],
			messages: [{ role: "user", content: "hello ".repeat(400) }],
			contextWindow: 200_000,
			reportedTokens: 20_000,
		});
		const win = renderUsageBarMap(breakdown, "window", 20);
		const fit = renderUsageBarMap(breakdown, "fit", 20);
		expect(win.label).toContain("Window");
		expect(fit.label).toContain("Fit");
		expect(win.bar.length).toBe(22); // "[" + 20 chars + "]"
		expect(fit.bar.length).toBe(22);
	});
});

describe("PayloadGuard observe-only capture and redaction", () => {
	it("redacts base64 images and opaque thinking signatures without mutating the payload", () => {
		const rawBase64 = `iVBORw0KGgoAAAANSUhEUgAAAAUA${"X".repeat(500)}`;
		const signature = `opaque-sig-${"Z".repeat(200)}`;
		const payload = {
			model: "claude-sonnet-4",
			system: [{ type: "text", text: "Base", cache_control: { type: "ephemeral" } }],
			messages: [
				{
					role: "user",
					content: [
						{ type: "image", mimeType: "image/png", data: rawBase64 },
						{ type: "image_url", image_url: { url: `data:image/png;base64,${rawBase64}` } },
					],
				},
				{
					role: "assistant",
					content: [
						{ type: "thinking", thinking: "hmm", thinkingSignature: signature, thoughtSignature: signature },
					],
				},
			],
			tools: [{ name: "read" }, { name: "injected_tool" }],
		};

		const snapshotBefore = JSON.stringify(payload);
		const guard = new PayloadGuard();
		guard.recordContextBaseline([{ role: "user", content: "hi" }], ["read"]);
		const obs = guard.observeSync(payload);

		// Original payload must be completely untouched
		expect(JSON.stringify(payload)).toBe(snapshotBefore);

		expect(obs.metrics.api).toBe("anthropic-messages");
		expect(obs.metrics.cacheMarkers.count).toBe(1);
		expect(obs.metrics.cacheMarkers.types).toContain("ephemeral");
		expect(obs.metrics.redactedImages).toBe(2);
		expect(obs.metrics.redactedSignatures).toBe(2);

		const previewJson = JSON.stringify(obs.preview);
		expect(previewJson).not.toContain(rawBase64);
		expect(previewJson).not.toContain(signature);
		expect(previewJson).toContain("image-base64-redacted");
		expect(previewJson).toContain("signature-redacted");

		expect(obs.diffs).toContainEqual({ kind: "payload-tool-change", toolName: "injected_tool", deltaTokens: 1 });
	});

	it("sanitizes standalone data URIs and handles unknown payload shapes safely", () => {
		const sanitized = sanitizeForObservation({ url: "data:image/jpeg;base64,ABCDEF" }) as { url: string };
		expect(sanitized.url).toContain("image-base64-redacted");

		const guard = new PayloadGuard();
		const obs = guard.observeSync({ weirdField: 123 });
		expect(obs.metrics.api).toBe("unknown-payload-shape");
		expect(obs.diffs).toEqual([{ kind: "payload-unsupported-api", api: "unknown-payload-shape" }]);
	});
});

describe("contextUsageExtension command, completions, subagent skip, and hooks", () => {
	it("returns early without registering commands or hooks when NYCODE_SUBAGENT=1", () => {
		vi.stubEnv("NYCODE_SUBAGENT", "1");
		const registerCommand = vi.fn();
		const on = vi.fn();
		contextUsageExtension({ registerCommand, on } as unknown as ExtensionAPI);
		expect(registerCommand).not.toHaveBeenCalled();
		expect(on).not.toHaveBeenCalled();
	});

	it("registers /context with completions and observe-only hooks that never mutate payloads", async () => {
		const handlers = new Map<string, (e: unknown, ctx?: unknown) => unknown>();
		let registeredCommand:
			| {
					getArgumentCompletions?: (prefix: string) => unknown;
					handler: (args: string, ctx: ExtensionCommandContext) => Promise<void>;
			  }
			| undefined;

		contextUsageExtension({
			on: (event: string, fn: (e: unknown, ctx?: unknown) => unknown) => {
				handlers.set(event, fn);
				return () => {};
			},
			registerCommand: (_name: string, cmd: typeof registeredCommand) => {
				registeredCommand = cmd;
			},
			getActiveTools: () => ["read"],
			getAllTools: () => [{ name: "read", description: "Read files", parameters: { type: "object" } }],
		} as unknown as ExtensionAPI);

		expect(registeredCommand).toBeDefined();
		const allCompletions = registeredCommand?.getArgumentCompletions?.("") as Array<{ value: string }>;
		expect(allCompletions.map((c) => c.value)).toEqual(["usage", "injections", "guard"]);
		const gCompletions = registeredCommand?.getArgumentCompletions?.("g") as Array<{ value: string }>;
		expect(gCompletions.map((c) => c.value)).toEqual(["guard"]);

		// Observe-only hooks always return undefined
		const payload = {
			model: "gpt-4.1",
			messages: [{ role: "user", content: "hi" }],
			tools: [{ function: { name: "read" } }],
		};
		expect(handlers.get("context_with_system")?.({ messages: [{ role: "user", content: "hi" }] })).toBeUndefined();
		expect(handlers.get("before_provider_request")?.({ payload })).toBeUndefined();

		// Wait for setImmediate deferred observation
		await new Promise((resolve) => setImmediate(resolve));

		const notes: Array<[string, string?]> = [];
		const ctx = {
			getContextUsage: () => ({ tokens: 12_000, contextWindow: 128_000, percent: 9.375 }),
			getSystemPrompt: () => "System base\n# Project rules\nRule 1",
			model: { contextWindow: 128_000 },
			sessionManager: {
				buildSessionProjection: () => ({ contextMessages: [{ role: "user", content: "hello" }] }),
			},
			ui: {
				notify: (msg: string, level?: string) => notes.push([msg, level]),
			},
		} as unknown as ExtensionCommandContext;

		await registeredCommand!.handler("", ctx);
		expect(notes.at(-1)?.[0]).toContain("Context breakdown");
		expect(notes.at(-1)?.[0]).toContain("Window");
		expect(notes.at(-1)?.[0]).toContain("Fit");

		await registeredCommand!.handler("usage", ctx);
		expect(notes.at(-1)?.[0]).toContain("System prompt base");

		await registeredCommand!.handler("injections", ctx);
		expect(notes.at(-1)?.[0]).toContain("Context injections & sections");
		expect(notes.at(-1)?.[0]).toContain("openai-completions");

		await registeredCommand!.handler("guard", ctx);
		expect(notes.at(-1)?.[0]).toContain("Payload guard (observe-only)");
		expect(notes.at(-1)?.[0]).toContain("gpt-4.1");

		// session_shutdown clears retained observation
		handlers.get("session_shutdown")?.({});
		await registeredCommand!.handler("guard", ctx);
		expect(notes.at(-1)?.[0]).toContain("no provider request observed yet");
	});

	it("preserves formatContextUsage helper output", () => {
		expect(formatContextUsage({ tokens: 4800, contextWindow: 32000, percent: 15 })).toBe(
			"Context usage\n  Used:   4,800 tokens (15.0%)\n  Window: 32,000 tokens\n  Free:   27,200 tokens",
		);
	});
});
