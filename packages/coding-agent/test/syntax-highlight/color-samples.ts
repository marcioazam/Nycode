// Shared fixtures that pin which token kinds get which color (not raw highlight.js HTML), so a highlight.js upgrade
// shows exactly which colors moved. Markup: «role|text»; adjacent runs with the same role are merged.
import hljs from "highlight.js";
import { hljsToAnsi, ONE_DARK } from "../../src/extensions/code-blocks/syntax.ts";
import { highlightCode } from "../../src/modes/interactive/theme/highlight/code-highlight.ts";
import { getGlobalTheme } from "../../src/modes/interactive/theme/instance/theme-instance.ts";

export const SAMPLES: Record<string, string> = {
	typescript: [
		'import { a } from "x";',
		"// note",
		"export interface Foo extends Bar { n: number }",
		"class Pessoa extends Base {",
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"  private x: string = `a${1}`;",
		"  async run(p: Foo): Promise<void> { return this.go(/ab+/g, true, null) }",
		"}",
		"function soma(a: number, b = 2) { const t = [1, 0x10]; return a + b }",
	].join("\n"),
	python: [
		"@deco",
		"class A(B):",
		"    def f(self, x: int = 1) -> str:",
		'        """doc"""',
		'        s = f"a{x}"  # nota',
		"        return len(s) + 2.5 if None else True",
	].join("\n"),
	bash: [
		"npm install --save-dev typescript",
		'FOO=1 make -j4 | grep "ok" # c',
		'if [ -f "$HOME/x" ]; then echo $(date); fi',
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"for i in 1 2; do echo ${i}; done",
	].join("\n"),
	json: '{ "name": "x", "n": 1.5, "ok": true, "nil": null, "arr": [1, "a"], "o": { "k": "v" } }',
	diff: "--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n-old\n+new\n ctx",
};

type Run = readonly [role: string, text: string];

function merge(runs: Run[]): string {
	const out: Run[] = [];
	for (const run of runs) {
		if (run[1] === "") continue;
		const last = out.at(-1);
		if (last && last[0] === run[0]) out[out.length - 1] = [run[0], last[1] + run[1]];
		else out.push(run);
	}
	return out.map(([role, text]) => `«${role}|${text}»`).join("");
}

/** The theme token each run gets through `highlightCode` (the TUI path); `theme.fg` must be stubbed by the caller. */
export function themeRoles(lang: string): string[] {
	const code = SAMPLES[lang] ?? "";
	return highlightCode(code, lang).map((line) =>
		merge([...line.matchAll(/\{(\w+)\|([^\u0001]*?)\}(?=\{|$)/g)].map((m) => [m[1] ?? "", m[2] ?? ""] as const)),
	);
}

/** Stubs `fg`/`italic`/`bold`/`underline` of the global theme so each styled run prints as `{role|text}`. */
export function markTheme(): void {
	const t = getGlobalTheme();
	if (!t) throw new Error("theme not initialized");
	t.fg = ((role: string, text: string) => `{${role}|${text}}`) as typeof t.fg;
	t.italic = (text: string) => `{italic|${text}}`;
	t.bold = (text: string) => `{bold|${text}}`;
	t.underline = (text: string) => `{underline|${text}}`;
}

const HEX_ROLE = new Map<string, string>(
	Object.entries({
		text: ONE_DARK.text,
		command: ONE_DARK.command.color ?? "",
		flag: ONE_DARK.flag.color ?? "",
		comment: "#7f848e",
		keyword: "#c678dd",
		function: "#61aeee",
		string: "#98c379",
		variable: "#d19a66",
		type: "#e6c07b",
		literal: "#56b6c2",
		subst: "#e06c75",
	}).map(([role, hex]) => [hex, role]),
);

/** The One Dark role each run gets through `hljsToAnsi` (the code-block path), `+i` for italic. */
export function blockRoles(lang: string): string[] {
	const code = SAMPLES[lang] ?? "";
	const html = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
	return hljsToAnsi(html, ONE_DARK, lang === "bash").map((line) => {
		const runs: Run[] = [];
		for (const m of line.matchAll(/\x1b\[38;2;(\d+);(\d+);(\d+)m((?:\x1b\[(?:3|23|1|22|4|24)m)*)([^\x1b]*)/g)) {
			const hex = `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
			const role = HEX_ROLE.get(hex) ?? hex;
			runs.push([m[4]?.includes("\x1b[3m") ? `${role}+i` : role, m[5] ?? ""]);
		}
		return merge(runs);
	});
}
