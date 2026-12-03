// Achado 07 (A-07): question arguments fixed before the schema check (JSON-string lists, stray carriage returns),
// option previews beside or under the options, free text in multi-select, and the collapsed one-line dialog.
import { describe, expect, it } from "vitest";
import { normalizeLineTerminators, prepareQuestionArguments } from "../../../src/core/question/normalize.ts";
import { type SelectState, selectKey } from "../../../src/extensions/_shared/ui/question-nav.ts";
import { askViaOverlay } from "../../../src/extensions/question/overlay.ts";
import { type DisplayOption, readSelectedIndices } from "../../../src/extensions/question/types.ts";
import { buildQuestionLines, previewLayout } from "../../../src/extensions/question/view.ts";
import { type Factory, fakeCtx, fakeEditor, fakeKb, other, stripTags, tagTheme } from "./question-fixtures.ts";

describe("prepareQuestionArguments", () => {
	it("decodes JSON-string lists and normalizes line terminators everywhere", () => {
		const raw = {
			question: "Which\r\none?\r",
			options: JSON.stringify([{ label: "a\rb", description: "x\r\ny" }, { label: "c" }]),
			questions: JSON.stringify([{ question: "q\r", options: '[{"label":"z"},{"label":"w"}]' }]),
		};
		expect(prepareQuestionArguments(raw)).toEqual({
			question: "Which\none?",
			options: [{ label: "ab", description: "x\ny" }, { label: "c" }],
			questions: [{ question: "q", options: [{ label: "z" }, { label: "w" }] }],
		});
	});

	it("leaves values it cannot repair for the schema to reject", () => {
		expect(prepareQuestionArguments(null)).toBeNull();
		expect(prepareQuestionArguments(["x"])).toEqual(["x"]);
		expect(prepareQuestionArguments({ options: "not json" })).toEqual({ options: ["not json"] });
		expect(prepareQuestionArguments({ options: '{"label":"a"}' })).toEqual({ options: ['{"label":"a"}'] });
		expect(prepareQuestionArguments({ options: 3 })).toEqual({ options: [3] });
		expect(normalizeLineTerminators("a\r\nb\rc")).toBe("a\nbc");
	});
});

describe("option previews", () => {
	const options: DisplayOption[] = [
		{ label: "tabs", preview: "```ts\nconst a = 1;\n```" },
		{ label: "spaces", preview: "two\nlines\nmore" },
	];
	const lines = (width: number, optionIndex = 0) =>
		stripTags(
			buildQuestionLines({
				width,
				question: "Indent?",
				options,
				optionIndex,
				editMode: false,
				multiSelect: false,
				checked: [false, false],
				editor: fakeEditor,
				theme: tagTheme,
			}),
		);

	it("places the focused preview beside the options from 100 columns and under them below that", () => {
		expect(previewLayout(120, options)).toBe("side-by-side");
		expect(previewLayout(80, options)).toBe("stacked");
		expect(previewLayout(120, [{ label: "x" }])).toBeUndefined();
		const wide = lines(120);
		expect(wide).toMatch(/1 {2}tabs.* │ ```ts/);
		expect(lines(80)).toContain("─── preview");
		expect(lines(120, 1)).toContain(" │ lines");
	});

	it("keeps the panel as tall as the tallest preview, so moving does not resize the dialog", () => {
		expect(lines(80, 0).split("\n")).toHaveLength(lines(80, 1).split("\n").length);
	});
});

describe("multi-select free text", () => {
	const options: DisplayOption[] = [{ label: "a" }, { label: "b" }, other, { label: "Chat", isChat: true }];
	const state = (): SelectState => ({
		index: 0,
		checked: [false, false, false, false],
		expanded: false,
		mode: "select",
		exit: 0,
	});

	it("opens the editor from the free-text row and never checks it", () => {
		const st = state();
		st.index = 2;
		expect(selectKey(" ", st, options, true)).toBeUndefined();
		expect(selectKey("\r", st, options, true)).toEqual({ edit: "free" });
		expect(selectKey("o", state(), options, true)).toEqual({ edit: "free" });
		const all = state();
		selectKey("a", all, options, true);
		expect(all.checked).toEqual([true, true, false, false]);
		selectKey("i", all, options, true);
		expect(all.checked).toEqual([false, false, false, false]);
		st.index = 2;
		expect(selectKey("n", st, options, true)).toBeUndefined();
	});

	it("answers with the checked options plus the typed text", async () => {
		let component: ReturnType<Factory> | undefined;
		const ctx = fakeCtx(
			(f: Factory) =>
				new Promise((resolve) => {
					component = f({ requestRender() {}, terminal: { rows: 24, columns: 80 } }, tagTheme, fakeKb, resolve);
				}),
		);
		const answer = askViaOverlay(
			{ question: "Which?", options: options.slice(0, 2), multiSelect: true },
			ctx,
			options.slice(0, 3),
			true,
		);
		for (const key of [" ", "o", "x", "y", "z", "\r"]) component?.handleInput(key);
		const value = await answer;
		expect(value).toEqual({ answer: "a, xyz", wasCustom: true });
		expect(readSelectedIndices(value)).toEqual([0]);
	});
});

describe("collapsed dialog", () => {
	it("collapses to one line with alt+q, keeps the draft, ignores other keys and expands again", async () => {
		let component: ReturnType<Factory> | undefined;
		const ctx = fakeCtx(
			(f: Factory) =>
				new Promise((resolve) => {
					component = f({ requestRender() {}, terminal: { rows: 24, columns: 80 } }, tagTheme, fakeKb, resolve);
				}),
		);
		const answer = askViaOverlay(
			{ question: "Which one?", options: [{ label: "a" }, { label: "b" }] },
			ctx,
			[{ label: "a" }, { label: "b" }, other],
			false,
		);
		component?.handleInput("o");
		component?.handleInput("h");
		component?.handleInput("\u001bq");
		const collapsed = stripTags(component?.render(80) ?? []);
		expect(collapsed.split("\n")).toHaveLength(2);
		expect(collapsed).toContain("Which one? · alt+q expande");
		component?.handleInput("\r");
		component?.handleInput("\u001bq");
		component?.handleInput("i");
		component?.handleInput("\r");
		expect(await answer).toEqual({ answer: "hi", wasCustom: true });
	});
});
