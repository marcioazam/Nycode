import type { Editor } from "@nycode/tui";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../src/core/extensions/types.ts";
import { KeybindingsManager } from "../../src/core/keybindings.ts";
import questionExtension from "../../src/extensions/question/index.ts";
import { normalizeLineTerminators, prepareQuestionArguments } from "../../src/extensions/question/normalize.ts";
import { askViaOverlay } from "../../src/extensions/question/overlay.ts";
import type { DisplayOption } from "../../src/extensions/question/types.ts";
import { buildQuestionLines, decidePreviewLayout } from "../../src/extensions/question/view.ts";
import type { Theme } from "../../src/modes/interactive/theme/theme.ts";

beforeEach(() => {
	vi.stubEnv("NYCODE_ASCII_ICONS", "1");
});

const plainTheme = {
	fg: (_c: string, s: string) => s,
	bold: (s: string) => s,
} as unknown as Theme;

const fakeEditor = { render: () => ["[editor]"] } as unknown as Editor;

function createHarnessTool() {
	type Handler = (event: unknown, ctx: unknown) => unknown;
	const handlers = new Map<string, Handler[]>();
	let tool:
		| {
				execute: (
					id: string,
					params: unknown,
					signal: AbortSignal | undefined,
					onUpdate: unknown,
					ctx: ExtensionContext,
				) => Promise<{ content: Array<{ type: string; text: string }>; details: unknown }>;
		  }
		| undefined;
	let activeTools = ["read", "question", "bash"];

	questionExtension({
		on: (name: string, fn: Handler) => {
			handlers.set(name, [...(handlers.get(name) ?? []), fn]);
			return () => {};
		},
		registerTool: (t: typeof tool) => {
			tool = t;
		},
		getActiveTools: () => [...activeTools],
		setActiveTools: (next: string[]) => {
			activeTools = [...next];
		},
		events: { on() {}, emit() {} },
	} as unknown as ExtensionAPI);

	return {
		tool: tool!,
		handlers,
		getActiveTools: () => [...activeTools],
		setActiveTools: (next: string[]) => {
			activeTools = [...next];
		},
	};
}

describe("question headless guard in before_agent_start", () => {
	it("removes question when !ctx.hasUI, restores when ctx.hasUI returns, and respects explicit --exclude-tools question", () => {
		const h = createHarnessTool();
		const beforeStart = h.handlers.get("before_agent_start")![0];

		// Headless turn removes question
		beforeStart({}, { hasUI: false });
		expect(h.getActiveTools()).toEqual(["read", "bash"]);

		// Returning to interactive restores question because headless guard removed it
		beforeStart({}, { hasUI: true });
		expect(h.getActiveTools()).toEqual(["read", "bash", "question"]);

		// Explicit exclusion (--exclude-tools question) must NEVER be undone
		h.setActiveTools(["read", "bash"]);
		beforeStart({}, { hasUI: false });
		expect(h.getActiveTools()).toEqual(["read", "bash"]);
		beforeStart({}, { hasUI: true });
		expect(h.getActiveTools()).toEqual(["read", "bash"]);
	});
});

describe("prepareQuestionArguments and normalizeLineTerminators", () => {
	it("decodes double-encoded JSON questions/options and strips lone carriage returns", () => {
		expect(normalizeLineTerminators("line1\r\nline2\rspoof")).toBe("line1\nline2spoof");

		const raw = {
			question: "Pick one?\r\nDetails\rhidden",
			header: "Mode\r!",
			options: JSON.stringify([
				{ label: "Fast\r", description: "Low latency\r\nok", preview: "```ts\r\nconst x = 1;\r```" },
				{ label: "Safe", preview: "strict mode" },
			]),
		};
		const prepared = prepareQuestionArguments(raw);
		expect(prepared.question).toBe("Pick one?\nDetailshidden");
		expect(prepared.header).toBe("Mode!");
		expect(prepared.options).toEqual([
			{ label: "Fast", description: "Low latency\nok", preview: "```ts\nconst x = 1;```" },
			{ label: "Safe", preview: "strict mode" },
		]);

		const batchPrepared = prepareQuestionArguments({
			questions: JSON.stringify([
				{
					question: "Batch Q\r",
					options: JSON.stringify([{ label: "A\r\n1" }, { label: "B" }]),
				},
			]),
		});
		expect(batchPrepared.questions).toHaveLength(1);
		expect(batchPrepared.questions?.[0].question).toBe("Batch Q");
		expect(batchPrepared.questions?.[0].options[0].label).toBe("A\n1");
	});
});

describe("options[].preview rendering and echo", () => {
	const previewOptions: DisplayOption[] = [
		{ label: "Option A", description: "First", preview: "const mode = 'fast';\nrunFast();" },
		{ label: "Option B", description: "Second", preview: "const mode = 'safe';" },
	];

	it("renders side-by-side at >= 100 columns and stacked at < 100 columns", () => {
		expect(decidePreviewLayout(100)).toBe("side-by-side");
		expect(decidePreviewLayout(99)).toBe("stacked");

		const wide = buildQuestionLines({
			width: 110,
			question: "Choose implementation?",
			options: previewOptions,
			optionIndex: 0,
			editMode: false,
			multiSelect: false,
			checked: [],
			editor: fakeEditor,
			theme: plainTheme,
		});
		// Side-by-side places Option A and preview panel on the same row separated by │
		expect(wide.some((l) => l.includes("Option A") && l.includes("│") && l.includes("preview: Option A"))).toBe(true);

		const narrow = buildQuestionLines({
			width: 80,
			question: "Choose implementation?",
			options: previewOptions,
			optionIndex: 0,
			editMode: false,
			multiSelect: false,
			checked: [],
			editor: fakeEditor,
			theme: plainTheme,
		});
		// Stacked puts preview heading on its own row without side-by-side column divider
		expect(narrow.some((l) => l.includes(" │ "))).toBe(false);
		expect(narrow.some((l) => l.includes("preview: Option A"))).toBe(true);
		expect(narrow.some((l) => l.includes("runFast();"))).toBe(true);
	});

	it("echoes selected preview in tool output", async () => {
		const h = createHarnessTool();
		const ctx = {
			hasUI: true,
			mode: "tui",
			sessionManager: { getSessionId: () => "s" },
			ui: {
				custom: (
					factory: (
						tui: { requestRender(): void; terminal: { rows: number; columns: number } },
						theme: Theme,
						kb: KeybindingsManager,
						done: (v: unknown) => void,
					) => { handleInput(d: string): void; render(w: number): string[] },
				) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {}, terminal: { rows: 24, columns: 110 } },
							plainTheme,
							new KeybindingsManager(),
							resolve,
						);
						comp.handleInput("1");
					}),
			},
		} as unknown as ExtensionContext;

		const res = await h.tool.execute(
			"call-1",
			{ question: "Choose?", options: previewOptions },
			undefined,
			undefined,
			ctx,
		);
		expect(res.content[0].text).toContain("User selected: 1. Option A");
		expect(res.content[0].text).toContain("selected preview:");
		expect(res.content[0].text).toContain("runFast();");
	});
});

describe("multiSelect Type something. and inline collapse/expand", () => {
	it("combines checked labels and custom text in multiSelect", async () => {
		const h = createHarnessTool();
		const ctx = {
			hasUI: true,
			mode: "tui",
			sessionManager: { getSessionId: () => "s" },
			ui: {
				custom: (
					factory: (
						tui: { requestRender(): void; terminal: { rows: number; columns: number } },
						theme: Theme,
						kb: KeybindingsManager,
						done: (v: unknown) => void,
					) => { handleInput(d: string): void },
				) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {}, terminal: { rows: 24, columns: 80 } },
							plainTheme,
							new KeybindingsManager(),
							resolve,
						);
						// Check option 1 ("alpha"), open custom text via "o", type "custom", submit
						comp.handleInput(" ");
						comp.handleInput("o");
						for (const ch of "custom") comp.handleInput(ch);
						comp.handleInput("\r");
					}),
			},
		} as unknown as ExtensionContext;

		const res = await h.tool.execute(
			"call-2",
			{
				question: "Which tags?",
				options: [{ label: "alpha" }, { label: "beta" }],
				multiSelect: true,
			},
			undefined,
			undefined,
			ctx,
		);
		expect(res.content[0].text).toBe("User wrote: alpha, custom");
	});

	it("toggles 1-line inline collapse via app.question.toggleCollapse (ctrl+]) while preserving draft state", async () => {
		const renderedSnapshots: string[][] = [];
		const ctx = {
			hasUI: true,
			mode: "tui",
			sessionManager: { getSessionId: () => "s" },
			ui: {
				custom: (
					factory: (
						tui: { requestRender(): void; terminal: { rows: number; columns: number } },
						theme: Theme,
						kb: KeybindingsManager,
						done: (v: unknown) => void,
					) => { handleInput(d: string): void; render(w: number): string[] },
				) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {}, terminal: { rows: 24, columns: 80 } },
							plainTheme,
							new KeybindingsManager(),
							resolve,
						);
						// Start checking option 1 and typing custom draft
						comp.handleInput(" ");
						comp.handleInput("o");
						for (const ch of "draft") comp.handleInput(ch);

						// Collapse via ctrl+] (\x1d) -> 1-line inline summary
						comp.handleInput("\x1d");
						renderedSnapshots.push(comp.render(80));

						// Stray keypress while collapsed does not alter draft
						comp.handleInput("z");

						// Expand via ctrl+] (\x1d) -> draft and checked option preserved!
						comp.handleInput("\x1d");
						renderedSnapshots.push(comp.render(80));

						// Submit preserved draft + checked option
						comp.handleInput("\r");
					}),
			},
		} as unknown as ExtensionContext;

		const answer = await askViaOverlay(
			{ question: "Keep draft?", options: [{ label: "alpha" }, { label: "beta" }], multiSelect: true },
			ctx,
			[{ label: "alpha" }, { label: "beta" }, { label: "Type something.", isOther: true }],
			true,
		);

		expect(renderedSnapshots[0]).toHaveLength(1);
		expect(renderedSnapshots[0][0]).toContain("Keep draft?");
		expect(renderedSnapshots[1].length).toBeGreaterThan(1);
		expect(answer).toEqual({ answer: "alpha, draft", wasCustom: true });
	});
});
