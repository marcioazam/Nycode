/** Rendering of the question overlay (options list, detail panel, editor) and of the result block in the chat. */

import { type Editor, Text, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@nycode/tui";
import type { Theme } from "../../modes/interactive/theme/theme.ts";
import {
	batchHeader,
	type EditKind,
	isRecommended,
	navFooter,
	type Tab,
	tabsLine,
} from "../_shared/ui/question-nav.ts";
import { sanitizarTextoPlano } from "../ui/a11y.ts";
import { type DisplayOption, matchMultiSelectIndices, type PreviewLayoutMode } from "./types.ts";

export const PREVIEW_SIDE_BY_SIDE_MIN_WIDTH = 100;

export function decidePreviewLayout(width: number): PreviewLayoutMode {
	return width >= PREVIEW_SIDE_BY_SIDE_MIN_WIDTH ? "side-by-side" : "stacked";
}

const safeLine = (s: string): string => sanitizarTextoPlano(s).replace(/[\t\n]+/g, " ");
const safeText = (s: string): string => sanitizarTextoPlano(s).replace(/\t/g, " ");

function checkbox(checked: boolean | undefined): string {
	if (checked === undefined) return "";
	return checked ? "[x] " : "[ ] ";
}

/** Shown in the overlay in place of the free-text option's label; the label itself
 * stays the logic value (`isOther` is what the code keys on). */
const OTHER_LABEL = "Outra resposta…";

/** A trailing "(…)" in a label (e.g. "(Recomendado · ~80%)") is shown as a dim tag after it, not as part of the label. */
const LABEL_TAG = /^(.*\S)\s*\(([^()]*)\)\s*$/;
const tagOf = (text: string): string => text.toLowerCase().replaceAll("recomendado", "recomendada");

/** Question icon: two speech bubbles where a Nerd Font is known to render (kitty or NYCODE_NERD_FONT=1; ASCII request wins), else `?`. */
export const questionGlyph = (env: Record<string, string | undefined> = process.env): string => {
	const ascii = Boolean(env.NYCODE_ASCII_ICONS) || env.TERM === "dumb" || env.TERM === "linux";
	return !ascii && (env.NYCODE_NERD_FONT === "1" || env.TERM === "xterm-kitty" || Boolean(env.KITTY_WINDOW_ID))
		? "\ueac7"
		: "?";
};
/** Space after the glyph: kitty draws a Nerd Font icon over the following cell, so there it takes two to keep a gap. */
const glyphGap = (env: Record<string, string | undefined>): string => {
	const ascii = Boolean(env.NYCODE_ASCII_ICONS) || env.TERM === "dumb" || env.TERM === "linux";
	return !ascii && (env.TERM === "xterm-kitty" || Boolean(env.KITTY_WINDOW_ID)) ? "  " : " ";
};

export interface QuestionView {
	width: number;
	question: string;
	header?: string;
	options: DisplayOption[];
	optionIndex: number;
	editMode: boolean;
	multiSelect: boolean;
	checked: boolean[];
	editor: Editor;
	theme: Theme;
	/** Claude: "You see a countdown for the last 20 seconds." Undefined the rest of
	 * the idle window, and always when there is no configured timeout at all. */
	countdownSeconds?: number;
	/** Batch of questions: tabs in the header and the ←→ footer hint. */
	batch?: { tabs: Tab[]; current: number };
	/** `e` toggle: every option's description instead of the focused one's. */
	expanded?: boolean;
	/** What the editor is for; free text when unset. */
	editKind?: EditKind;
	/** The row of the answer already confirmed (a revisited batch question): green with ✔. */
	confirmed?: number;
	/** Inline collapse state toggled via app.question.toggleCollapse. */
	collapsed?: boolean;
	/** Display hint for the collapse/expand shortcut. */
	collapseHint?: string;
}

export function buildCollapsedQuestionLine(view: QuestionView): string {
	const { width, question, header, theme, collapseHint = "ctrl+]" } = view;
	const singleLineQuestion = safeLine(question).replace(/\s+/g, " ").trim();
	const safeHeader = header ? safeLine(header) : "";
	const prefix = ` ${theme.fg("accent", questionGlyph())}${glyphGap(process.env)}${theme.bold("pergunta")}${safeHeader ? theme.fg("dim", ` · ${safeHeader}`) : ""}`;
	const hint = theme.fg("dim", ` · ${collapseHint} expandir`);
	const remaining = Math.max(4, width - visibleWidth(prefix) - visibleWidth(hint) - 3);
	const snippet = truncateToWidth(singleLineQuestion, remaining, "…");
	return truncateToWidth(`${prefix}  ${theme.fg("text", snippet)}${hint}`, width);
}

function buildPreviewPanelLines(
	options: readonly DisplayOption[],
	parts: readonly { label: string; tag: string }[],
	optionIndex: number,
	panelWidth: number,
	theme: Theme,
): string[] {
	const safeWidth = Math.max(12, panelWidth);
	const renderPreviewRows = (preview: string | undefined): string[] => {
		if (!preview) return [theme.fg("dim", "(no preview)")];
		const out: string[] = [];
		for (const rawLine of safeText(preview).split("\n")) {
			if (rawLine === "") {
				out.push("");
				continue;
			}
			for (const wrappedLine of wrapTextWithAnsi(rawLine, Math.max(1, safeWidth - 1))) {
				out.push(` ${theme.fg("text", wrappedLine)}`);
			}
		}
		return out;
	};

	const allPanels = options.map((opt) => renderPreviewRows(opt.preview));
	const stableHeight = Math.max(1, ...allPanels.map((p) => p.length));
	const titleName = parts[optionIndex]?.label ?? "";
	const heading = truncateToWidth(
		` ${theme.fg("dim", "─── ")}${theme.fg("accent", `preview: ${titleName}`)} ${theme.fg("dim", "─".repeat(Math.max(0, safeWidth - visibleWidth(titleName) - 16)))}`,
		safeWidth,
	);
	const activeRows = allPanels[optionIndex] ?? [theme.fg("dim", "(no preview)")];
	const rows: string[] = [heading];
	for (let i = 0; i < stableHeight; i++) {
		rows.push(truncateToWidth(activeRows[i] ?? "", safeWidth));
	}
	return rows;
}

export function buildQuestionLines(view: QuestionView): string[] {
	const {
		width,
		question,
		header,
		options,
		optionIndex,
		editMode,
		multiSelect,
		checked,
		editor,
		theme,
		countdownSeconds,
		batch,
		expanded,
		editKind = "free",
		confirmed,
	} = view;
	if (view.collapsed) {
		return [buildCollapsedQuestionLine(view)];
	}
	const lines: string[] = [];
	const add = (s: string) => lines.push(truncateToWidth(s, width));

	// Variant B: a short numbered list (title only), the recommended option marked with a star at the
	// right, and a detail panel with the full description of the focused option only. The panel keeps the height of
	// the tallest description so the dialog does not jump while moving. Nothing is cut with "...".
	const wrapped = (text: string, indent: string): string[] =>
		wrapTextWithAnsi(text, Math.max(1, width - indent.length)).map((row) => indent + row);
	const kind = theme.fg("dim", multiSelect ? "escolha um ou mais" : "escolha uma");
	const safeHeader = header ? safeLine(header) : "";
	const title = ` ${theme.fg("accent", questionGlyph())}${glyphGap(process.env)}${theme.bold("pergunta")}${safeHeader && !batch ? theme.fg("dim", ` · ${safeHeader}`) : ""}`;
	add(theme.fg("accent", "─".repeat(width)));
	if (batch)
		for (const row of batchHeader(
			title,
			tabsLine(
				batch.tabs.map((tab) => ({ ...tab, label: safeLine(tab.label) })),
				batch.current,
				theme,
			),
			theme.fg(
				"dim",
				`${batch.current + 1}/${batch.tabs.length} · ${multiSelect ? "escolha um ou mais" : "escolha uma"}`,
			),
			width,
		))
			add(row);
	else add(`${title}${" ".repeat(Math.max(2, width - visibleWidth(title) - visibleWidth(kind) - 1))}${kind}`);
	for (const row of wrapped(safeText(question), " ")) lines.push(theme.fg("text", row));
	lines.push("");

	const parts = options.map((opt) => {
		const rawLabel = safeLine(opt.label);
		const m = opt.isOther === true ? null : LABEL_TAG.exec(rawLabel);
		return { label: opt.isOther === true ? OTHER_LABEL : m ? m[1] : rawLabel, tag: m ? tagOf(m[2]) : "" };
	});
	const anyDescription = options.some((o) => o.description);
	const anyPreview = options.some((o) => Boolean(o.preview));
	const previewLayout: PreviewLayoutMode | undefined = anyPreview ? decidePreviewLayout(width) : undefined;
	const optionAreaWidth = previewLayout === "side-by-side" ? Math.max(36, Math.floor((width - 3) * 0.48)) : width;
	const optionLines: string[] = [];
	const pushOption = (s: string) => optionLines.push(truncateToWidth(s, optionAreaWidth));
	const wrapOption = (text: string, indent: string): string[] =>
		wrapTextWithAnsi(text, Math.max(1, optionAreaWidth - indent.length)).map((row) => indent + row);

	for (let i = 0; i < options.length; i++) {
		const opt = options[i];
		const focus = i === optionIndex;
		const box = multiSelect && opt.isOther !== true && opt.isChat !== true ? checkbox(checked[i]) : "";
		const edit = opt.isOther === true && editMode && editKind === "free" ? " ✎" : "";
		const tag = parts[i].tag
			? parts[i].tag.startsWith("recomendada")
				? theme.fg("syntaxType", `★ ${parts[i].tag}`)
				: theme.fg("dim", parts[i].tag)
			: "";
		const done = i === confirmed;
		const label = `${box}${parts[i].label}${edit}${done ? " ✔" : ""}`;
		const tone = done ? "success" : "accent";
		const head = ` ${focus ? theme.fg(tone, theme.bold(`❯ ${i + 1}`)) : `  ${theme.fg("dim", String(i + 1))}`}  ${focus ? theme.fg(tone, theme.bold(label)) : theme.fg(done ? "success" : "text", label)}`;
		const left = head;
		const row = truncateToWidth(
			tag
				? `${left}${" ".repeat(Math.max(2, optionAreaWidth - visibleWidth(left) - visibleWidth(tag) - 1))}${tag}`
				: left,
			optionAreaWidth,
		);
		// Recommended option: system-palette cyan (theme token syntaxType = vars.cyan) on the bluish toolPendingBg across the whole row, focused or not. A reset inside the
		// row (truncation closes colors) would drop it, so it is reopened.
		const paint =
			parts[i].tag.startsWith("recomendada") && typeof theme.bg === "function"
				? (x: string) => theme.bg("toolPendingBg", x)
				: undefined;
		if (!paint) optionLines.push(row);
		else {
			const open = paint("\u0000").split("\u0000")[0] ?? "";
			optionLines.push(
				paint(
					row.replace(/\x1b\[(?:0|49)?m/g, (m) => m + open) +
						" ".repeat(Math.max(0, optionAreaWidth - visibleWidth(row))),
				),
			);
		}
	}

	if (anyDescription && expanded) {
		for (let i = 0; i < options.length; i++) {
			if (!options[i].description) continue;
			optionLines.push("");
			pushOption(` ${theme.fg("accent", parts[i].label)}`);
			for (const row of wrapOption(safeText(options[i].description as string), " "))
				optionLines.push(theme.fg("text", row));
		}
	} else if (anyDescription) {
		const panels = options.map((o) => (o.description ? wrapOption(safeText(o.description), " ") : []));
		const height = Math.max(...panels.map((p) => p.length));
		const name = parts[optionIndex]?.label ?? "";
		optionLines.push("");
		pushOption(
			` ${theme.fg("dim", "─── ")}${theme.fg("accent", name)} ${theme.fg("dim", "─".repeat(Math.max(0, optionAreaWidth - visibleWidth(name) - 7)))}`,
		);
		const rows = panels[optionIndex] ?? [];
		for (let r = 0; r < height; r++) optionLines.push(r < rows.length ? theme.fg("text", rows[r]) : "");
	}

	if (previewLayout === "side-by-side") {
		const rightWidth = Math.max(20, width - optionAreaWidth - 3);
		const previewRows = buildPreviewPanelLines(options, parts, optionIndex, rightWidth, theme);
		const totalRows = Math.max(optionLines.length, previewRows.length);
		const sep = theme.fg("dim", " │ ");
		for (let r = 0; r < totalRows; r++) {
			const leftRow = truncateToWidth(optionLines[r] ?? "", optionAreaWidth);
			const leftPad = " ".repeat(Math.max(0, optionAreaWidth - visibleWidth(leftRow)));
			const rightRow = truncateToWidth(previewRows[r] ?? "", rightWidth);
			add(`${leftRow}${leftPad}${sep}${rightRow}`);
		}
	} else {
		for (const row of optionLines) lines.push(row);
		if (previewLayout === "stacked") {
			lines.push("");
			const previewRows = buildPreviewPanelLines(options, parts, optionIndex, width, theme);
			for (const row of previewRows) add(row);
		}
	}

	if (editMode) {
		lines.push("");
		add(
			theme.fg(
				"muted",
				editKind === "free" ? " Sua resposta:" : editKind === "note" ? " Nota (opcional):" : " Motivo (opcional):",
			),
		);
		for (const line of editor.render(width - 2)) {
			add(` ${line}`);
		}
	}

	lines.push("");
	add(
		theme.fg(
			"dim",
			editMode
				? " ⏎ envia · esc sai"
				: navFooter({
						multi: multiSelect,
						count: options.length,
						batch: batch !== undefined,
						rec: options.some(isRecommended),
						width,
					}),
		),
	);
	if (countdownSeconds !== undefined) {
		add(theme.fg("warning", ` Auto-continuing in ${countdownSeconds}s if idle · press any key to stay`));
	}
	add(theme.fg("accent", "─".repeat(width)));

	return lines;
}

/** One option row: a trailing "(…)" in the label moves after it, dim, lowercase, no parentheses. */
function optionRow(label: string, mark: "on" | "off" | "pending", theme: Theme): string {
	const safe = safeLine(label);
	const m = LABEL_TAG.exec(safe);
	const text = m ? m[1] : safe;
	const suffix = m ? `  ${theme.fg("dim", tagOf(m[2]))}` : "";
	if (mark === "on") return `  ${theme.fg("success", "●")} ${theme.fg("text", text)}${suffix}`;
	const tone = mark === "pending" ? "muted" : "dim";
	return `  ${theme.fg(tone, "○")} ${theme.fg(tone, text)}${suffix}`;
}

export interface QuestionView1 {
	question: string;
	header?: string;
	labels: string[];
	multiSelect?: boolean;
	/** Undefined while awaiting the answer; null when cancelled. */
	answer?: string | null;
	wasCustom?: boolean;
	timedOut?: boolean;
	skipped?: boolean;
	delegated?: boolean;
	note?: string;
	pending?: boolean;
	chat?: boolean;
	selectedIndices?: number[];
}

/** Result block of one question (variant A): state + icon + title + ANSWER on the header, the question below behind a
 * rail; the option list only when expanded. `hint` is the expand key text. */
function questionBlock(v: QuestionView1, theme: Theme, expanded: boolean, hint: string): string[] {
	// Fixed title; the model's short label (header) follows, dimmed: alone it reads as a stray word.
	const header = v.header ? safeLine(v.header) : "";
	const title = theme.fg("toolTitle", theme.bold("pergunta")) + (header ? ` ${theme.fg("dim", `· ${header}`)}` : "");
	const rawAnswer = v.answer ?? "";
	const answer = safeLine(rawAnswer);
	const note = v.note ? safeLine(v.note) : "";
	const cancelled = v.answer === null;
	const failed = cancelled || (v.timedOut === true && rawAnswer === "");
	const shown = v.wasCustom || v.multiSelect ? answer : (LABEL_TAG.exec(answer)?.[1] ?? answer);
	const outcome = v.chat
		? theme.fg("warning", "quer conversar sobre a pergunta")
		: v.skipped
			? `${theme.fg("dim", "↷ pulada")} ${theme.fg("dim", "· o agente decide")}`
			: v.delegated
				? `${theme.fg("accent", "decide você")}${note ? theme.fg("dim", ` · ${note}`) : ""}`
				: v.pending
					? `${theme.fg("dim", "não respondida")}`
					: cancelled
						? `${theme.fg("warning", "cancelada")} ${theme.fg("dim", "· sem resposta")}`
						: failed
							? `${theme.fg("warning", "tempo esgotado")} ${theme.fg("dim", "· seguiu sem resposta")}`
							: theme.fg("success", shown) + (note ? theme.fg("dim", ` · nota: ${note}`) : "");
	// Sem ícone de estado no chat: a resposta já diz o estado na cor dele; os 2 espaços mantêm o ícone na coluna das tools.
	const state = v.answer === undefined ? "" : "  ";
	const rail = theme.fg("dim", "│");
	const asked = safeText(v.question)
		.split("\n")
		.map((row) => `${rail} ${theme.fg("muted", row)}`);
	asked[asked.length - 1] += theme.fg("dim", ` · ${hint} ${expanded ? "fecha" : "abre"}`);
	const lines = [
		`${state}${theme.fg("accent", questionGlyph())}${glyphGap(process.env)}${title}  ${outcome}`,
		...asked,
	];
	if (!expanded) return lines;
	const selectedSet =
		!failed && !v.wasCustom && v.multiSelect
			? v.selectedIndices !== undefined
				? new Set(v.selectedIndices)
				: matchMultiSelectIndices(v.labels, rawAnswer)
			: undefined;
	for (let i = 0; i < v.labels.length; i++) {
		const label = v.labels[i]!;
		const hit = failed || v.wasCustom ? false : selectedSet !== undefined ? selectedSet.has(i) : rawAnswer === label;
		lines.push(`${rail} ${optionRow(label, hit ? "on" : "off", theme).trimStart()}`);
	}
	if (v.wasCustom && !failed) lines.push(`${rail} ${theme.fg("success", "●")} ${theme.fg("text", answer)}`);
	return lines;
}

export const blocks = (views: QuestionView1[], theme: Theme, expanded: boolean, hint: string): Text =>
	new Text(views.map((v) => questionBlock(v, theme, expanded, hint).join("\n")).join("\n\n"), 0, 0);
