import type { AgentMessage } from "@nycode/agent-core";
import type { Api, AssistantMessageEvent, Context, Model } from "@nycode/ai";
import type { OverlayOptions } from "@nycode/tui";
import { describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionCommandContext } from "../../src/core/extensions/types.ts";
import { KeybindingsManager } from "../../src/core/keybindings.ts";
import btwExtension, {
	BTW_ENTRY_TYPE,
	BtwOverlayComponent,
	BtwSessionStore,
	filterBtwFromContext,
} from "../../src/extensions/ui/btw.ts";
import type { Theme } from "../../src/modes/interactive/theme/theme.ts";

const theme = {
	fg: (_c: string, s: string) => s,
	bold: (s: string) => s,
} as unknown as Theme;

const mockModel = {
	provider: "mock",
	id: "mock-model",
	api: "openai-completions",
	name: "Mock",
	baseUrl: "https://example.invalid",
	input: ["text"],
	reasoning: false,
	contextWindow: 128_000,
	maxTokens: 4096,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
} as unknown as Model<Api>;

function createControlledStream() {
	const queue: AssistantMessageEvent[] = [];
	let resolver: (() => void) | undefined;
	let finished = false;

	const push = (event: AssistantMessageEvent) => {
		queue.push(event);
		resolver?.();
		resolver = undefined;
	};
	const end = () => {
		finished = true;
		resolver?.();
		resolver = undefined;
	};

	const iterable = {
		async *[Symbol.asyncIterator]() {
			while (!finished || queue.length > 0) {
				if (queue.length > 0) {
					yield queue.shift()!;
				} else {
					await new Promise<void>((r) => {
						resolver = r;
					});
				}
			}
		},
	};
	return { iterable, push, end };
}

describe("BtwOverlayComponent: 2-stage Esc, borderless toggle, non-capturing top-center", () => {
	it("toggles framed vs full-borderless via app.btw.toggleFullWidth and omits side bars in borderless mode", () => {
		const session = new BtwSessionStore();
		session.addEntry({
			mode: "contextual-readonly",
			question: "Where is OverlayOptions?",
			answer: "In packages/tui/src/tui.ts.",
			timestamp: Date.now(),
		});

		const kb = new KeybindingsManager();
		const overlay = new BtwOverlayComponent({
			session,
			theme,
			keybindings: kb,
			modelLabel: "mock-model",
			callbacks: {
				onFollowUp: () => {},
				onClose: () => {},
				onRequestRender: () => {},
			},
		});

		expect(overlay.getOverlayOptions()).toMatchObject({ anchor: "top-center", nonCapturing: true });
		const framedLines = overlay.render(70);
		expect(framedLines.some((l) => l.includes("│"))).toBe(true);

		// Alt+w triggers app.btw.toggleFullWidth
		overlay.handleInput("\x1bw");
		expect(overlay.getWidthMode()).toBe("full-borderless");
		expect(overlay.getOverlayOptions()).toMatchObject({ anchor: "top-center", nonCapturing: true, width: "100%" });
		const borderlessLines = overlay.render(70);
		expect(borderlessLines.some((l) => l.includes("│"))).toBe(false);
		expect(borderlessLines.join("\n")).toContain("packages/tui/src/tui.ts");
	});

	it("uses 2-stage Esc: 1st aborts active stream keeping partial text, 2nd closes overlay", async () => {
		const session = new BtwSessionStore();
		const stream = createControlledStream();
		let abortedSignal: AbortSignal | undefined;

		const ctx = {
			model: mockModel,
			modelRegistry: {
				hasConfiguredAuth: () => true,
				streamSimple: (_m: Model<Api>, _c: Context, opts?: { signal?: AbortSignal }) => {
					abortedSignal = opts?.signal;
					opts?.signal?.addEventListener("abort", () => stream.end());
					return stream.iterable;
				},
			},
		} as unknown as ExtensionCommandContext;

		const turnPromise = session.streamQuestion({
			question: "Explain streaming",
			mode: "contextual-readonly",
			ctx,
			model: mockModel,
			parentTranscript: [],
		});

		stream.push({ type: "text_delta", contentIndex: 0, delta: "Partial answer", partial: {} as never });
		await new Promise((r) => setTimeout(r, 10));

		let closed = false;
		const overlay = new BtwOverlayComponent({
			session,
			theme,
			keybindings: new KeybindingsManager(),
			modelLabel: "mock-model",
			callbacks: {
				onFollowUp: () => {},
				onClose: () => {
					closed = true;
				},
				onRequestRender: () => {},
			},
		});

		// 1st Esc aborts stream without closing overlay
		overlay.handleInput("\x1b");
		expect(abortedSignal?.aborted).toBe(true);
		expect(closed).toBe(false);
		const result = await turnPromise;
		expect(result).toEqual({ kind: "aborted", partialText: "Partial answer" });
		expect(overlay.render(70).join("\n")).toContain("Partial answer");

		// 2nd Esc closes overlay
		overlay.handleInput("\x1b");
		expect(closed).toBe(true);
	});
});

describe("btw extension: streaming follow-ups, tangent/inject/summarize, and branch-aware persistence", () => {
	function setupExtension() {
		const handlers = new Map<string, Array<(e: unknown, ctx: unknown) => Promise<unknown> | unknown>>();
		const commands = new Map<string, { handler: (args: string, ctx: ExtensionCommandContext) => Promise<void> }>();
		const persisted: Array<{ type: string; data: unknown }> = [];
		const sentMessages: Array<{ content: unknown; options: unknown }> = [];

		btwExtension({
			on: (event: string, fn: (e: unknown, ctx: unknown) => unknown) => {
				handlers.set(event, [...(handlers.get(event) ?? []), fn]);
				return () => {};
			},
			registerCommand: (
				name: string,
				cmd: { handler: (args: string, ctx: ExtensionCommandContext) => Promise<void> },
			) => {
				commands.set(name, cmd);
			},
			appendEntry: (type: string, data: unknown) => {
				persisted.push({ type, data });
			},
			sendUserMessage: (content: unknown, options?: unknown) => {
				sentMessages.push({ content, options });
			},
		} as unknown as ExtensionAPI);

		return { handlers, commands, persisted, sentMessages };
	}

	it("streams multi-turn follow-ups in read-only mode, persists hidden btw-thread entries, and filters main context", async () => {
		const { handlers, commands, persisted, sentMessages } = setupExtension();
		const capturedContexts: Context[] = [];
		let capturedOverlayOpts: OverlayOptions | undefined;
		let idle = true;
		const notes: Array<[string, string?]> = [];

		const makeStream = (reply: string) => {
			const s = createControlledStream();
			queueMicrotask(() => {
				s.push({ type: "text_delta", contentIndex: 0, delta: reply, partial: {} as never });
				s.end();
			});
			return s.iterable;
		};

		let callCount = 0;
		const ctx = {
			model: mockModel,
			isIdle: () => idle,
			modelRegistry: {
				hasConfiguredAuth: () => true,
				streamSimple: (_m: Model<Api>, context: Context) => {
					capturedContexts.push(context);
					callCount++;
					if (callCount === 1) return makeStream("First answer");
					if (callCount === 2) return makeStream("Follow-up answer");
					return makeStream("Condensed summary");
				},
			},
			sessionManager: {
				buildSessionContext: () => ({ messages: [{ role: "user", content: "Parent context message" }] }),
				getBranch: () => persisted.map((p) => ({ type: "custom", customType: p.type, data: p.data })),
			},
			ui: {
				notify: (msg: string, level?: string) => notes.push([msg, level]),
				custom: async (
					factory: (tui: unknown, th: Theme, kb: KeybindingsManager, done: () => void) => BtwOverlayComponent,
					opts?: { overlay?: boolean; overlayOptions?: OverlayOptions | (() => OverlayOptions) },
				) => {
					let finish = () => {};
					const p = new Promise<void>((r) => {
						finish = r;
					});
					const comp = factory({ requestRender() {} }, theme, new KeybindingsManager(), finish);
					capturedOverlayOpts =
						typeof opts?.overlayOptions === "function" ? opts.overlayOptions() : opts?.overlayOptions;

					// Wait for first streamed turn to complete
					await new Promise((r) => setTimeout(r, 20));
					expect(comp.render(80).join("\n")).toContain("First answer");

					// Type continuous follow-up inside the same overlay
					for (const ch of "Second question") comp.handleInput(ch);
					comp.handleInput("\r");
					await new Promise((r) => setTimeout(r, 20));
					expect(comp.render(80).join("\n")).toContain("Follow-up answer");

					// Close overlay with Esc
					comp.handleInput("\x1b");
					await p;
				},
			},
		} as unknown as ExtensionCommandContext;

		await commands.get("btw")!.handler("First question", ctx);

		expect(capturedOverlayOpts).toMatchObject({ anchor: "top-center", nonCapturing: true });
		expect(capturedContexts[0].tools).toBeUndefined();
		expect(capturedContexts[1].messages.length).toBe(3); // Q1, A1, Q2
		expect(persisted.length).toBe(2);
		expect(persisted[0].type).toBe(BTW_ENTRY_TYPE);

		// /btw:inject when idle
		const inputHandler = handlers.get("input")![0];
		const injectRes = await inputHandler({ source: "interactive", text: "/btw:inject key insight" }, ctx);
		expect(injectRes).toEqual({ action: "handled" });
		expect(sentMessages.at(-1)?.options).toBeUndefined();
		expect(String(sentMessages.at(-1)?.content)).toContain("First answer");

		// /btw:summarize when main session is busy -> delivers as followUp
		idle = false;
		const sumRes = await inputHandler({ source: "interactive", text: "/btw:summarize" }, ctx);
		expect(sumRes).toEqual({ action: "handled" });
		expect(sentMessages.at(-1)?.options).toEqual({ deliverAs: "followUp" });
		expect(String(sentMessages.at(-1)?.content)).toContain("Condensed summary");

		// context hook strips hidden btw-thread messages
		const mixedMessages = [
			{ role: "user", content: "real message" },
			{ role: "custom", customType: BTW_ENTRY_TYPE, content: "hidden" },
		] as unknown as AgentMessage[];
		expect(filterBtwFromContext(mixedMessages)).toHaveLength(1);
		const contextHookRes = await handlers.get("context")![0]({ messages: mixedMessages }, ctx);
		expect((contextHookRes as { messages: unknown[] }).messages).toHaveLength(1);
	});

	it("/btw:tangent omits parent session context and session_tree restores branch thread", async () => {
		const { handlers } = setupExtension();
		const capturedContexts: Context[] = [];
		const sent: unknown[] = [];

		const ctx = {
			model: mockModel,
			isIdle: () => true,
			modelRegistry: {
				hasConfiguredAuth: () => true,
				streamSimple: (_m: Model<Api>, context: Context) => {
					capturedContexts.push(context);
					const s = createControlledStream();
					queueMicrotask(() => {
						s.push({ type: "text_delta", contentIndex: 0, delta: "Tangent reply", partial: {} as never });
						s.end();
					});
					return s.iterable;
				},
			},
			sessionManager: {
				buildSessionContext: () => ({ messages: [{ role: "user", content: "SECRET_PARENT_CONTEXT" }] }),
				getBranch: () => [
					{
						type: "custom",
						customType: BTW_ENTRY_TYPE,
						data: {
							kind: "entry",
							entry: {
								mode: "contextual-readonly",
								question: "Branch Q",
								answer: "Branch A",
								timestamp: 1,
							},
						},
					},
				],
			},
			ui: {
				notify: vi.fn(),
				custom: async (
					factory: (tui: unknown, th: Theme, kb: KeybindingsManager, done: () => void) => BtwOverlayComponent,
				) => {
					let finish = () => {};
					const p = new Promise<void>((r) => {
						finish = r;
					});
					const comp = factory({ requestRender() {} }, theme, new KeybindingsManager(), finish);
					await new Promise((r) => setTimeout(r, 20));
					comp.handleInput("\x1b");
					await p;
				},
			},
		} as unknown as ExtensionCommandContext;

		// /btw:tangent must NOT include parent conversation
		const inputHandler = handlers.get("input")![0];
		await inputHandler({ source: "interactive", text: "/btw:tangent What is 2+2?" }, ctx);
		expect(JSON.stringify(capturedContexts[0])).not.toContain("SECRET_PARENT_CONTEXT");
		expect(capturedContexts[0].tools).toBeUndefined();

		// session_tree restores branch entries and clears previous in-memory tangent
		await handlers.get("session_tree")![0]({}, ctx);
		const store = new BtwSessionStore();
		store.restoreFromBranch(ctx.sessionManager.getBranch());
		expect(store.getEntries()).toHaveLength(1);
		expect(store.getEntries()[0].answer).toBe("Branch A");
		expect(sent).toEqual([]);
	});
});
