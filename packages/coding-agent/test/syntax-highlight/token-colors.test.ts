import { resetCapabilitiesCache, setCapabilities } from "@nycode/tui";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initTheme } from "../../src/modes/interactive/theme/theme.ts";
import { loadAllHighlightLanguages } from "../../src/syntax-highlight/syntax-highlight.ts";
import { markTheme, SAMPLES, themeRoles } from "./color-samples.ts";

// Which theme token each token kind gets in the TUI (`highlightCode`), per common language. Pinned so a highlight.js
// upgrade shows which colors moved (pinned on highlight.js 11.12; the 10.7 differences are listed in
// docs/audits/soteiros-coding-agent-2026-12-09.md); «role|text» runs, adjacent same-role runs merged.
const EXPECTED: Record<string, string[]> = {
	typescript: [
		'«syntaxKeyword|import»«text| { a } »«syntaxKeyword|from»«text| »«syntaxString|"x"»«text|;»',
		"«syntaxComment|// note»",
		"«syntaxKeyword|export»«text| »«syntaxKeyword|interface»«text| »«syntaxFunction|Foo»«text| »«syntaxKeyword|extends»«text| »«syntaxFunction|Bar»«text| { »«syntaxVariable|n»«text|: »«syntaxType|number»«text| }»",
		"«syntaxKeyword|class»«text| »«syntaxFunction|Pessoa»«text| »«syntaxKeyword|extends»«text| »«syntaxFunction|Base»«text| {»",
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"«text|  »«syntaxKeyword|private»«text| »«syntaxVariable|x»«text|: »«syntaxType|string»«text| = »«syntaxString|`a»«text|${»«syntaxNumber|1»«text|}»«syntaxString|`»«text|;»",
		"«text|  »«syntaxKeyword|async»«text| »«syntaxFunction|run»«text|(»«syntaxVariable|p»«text|: »«syntaxFunction|Foo»«text|): »«syntaxFunction|Promise»«text|<»«syntaxType|void»«text|> { »«syntaxKeyword|return»«text| »«syntaxType|this»«text|.»«syntaxFunction|go»«text|(»«syntaxString|/ab+/g»«text|, »«syntaxNumber|true»«text|, »«syntaxNumber|null»«text|) }»",
		"«text|}»",
		"«syntaxKeyword|function»«text| »«syntaxFunction|soma»«text|(»«syntaxVariable|a: »«syntaxType|number»«syntaxVariable|, b = »«syntaxNumber|2»«text|) { »«syntaxKeyword|const»«text| t = [»«syntaxNumber|1»«text|, »«syntaxNumber|0x10»«text|]; »«syntaxKeyword|return»«text| a + b }»",
	],
	python: [
		"«muted|@deco»",
		"«syntaxKeyword|class»«text| »«syntaxFunction|A»«text|(»«syntaxFunction|B»«text|):»",
		"«text|    »«syntaxKeyword|def»«text| »«syntaxFunction|f»«text|(»«syntaxVariable|self, x: »«syntaxType|int»«syntaxVariable| = »«syntaxNumber|1»«text|) -> »«syntaxType|str»«text|:»",
		'«text|        »«syntaxString|"""doc"""»',
		'«text|        s = »«syntaxString|f"a»«text|{x}»«syntaxString|"»«text|  »«syntaxComment|# nota»',
		"«text|        »«syntaxKeyword|return»«text| »«syntaxType|len»«text|(s) + »«syntaxNumber|2.5»«text| »«syntaxKeyword|if»«text| »«syntaxNumber|None»«text| »«syntaxKeyword|else»«text| »«syntaxNumber|True»",
	],
	bash: [
		// highlight.js 11.13 gives a command's options a color (scope `attr`).
		"«text|npm install »«syntaxVariable|--save-dev»«text| typescript»",
		'«text|FOO=1 make »«syntaxVariable|-j4»«text| | grep »«syntaxString|"ok"»«text| »«syntaxComment|# c»',
		'«syntaxKeyword|if»«text| [ »«syntaxVariable|-f»«text| »«syntaxString|"»«syntaxVariable|$HOME»«syntaxString|/x"»«text| ]; »«syntaxKeyword|then»«text| »«syntaxType|echo»«text| $(»«syntaxType|date»«text|); »«syntaxKeyword|fi»',
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"«syntaxKeyword|for»«text| i »«syntaxKeyword|in»«text| 1 2; »«syntaxKeyword|do»«text| »«syntaxType|echo»«text| »«syntaxVariable|${i}»«text|; »«syntaxKeyword|done»",
	],
	json: [
		'«syntaxPunctuation|{»«text| »«syntaxVariable|"name"»«syntaxPunctuation|:»«text| »«syntaxString|"x"»«syntaxPunctuation|,»«text| »«syntaxVariable|"n"»«syntaxPunctuation|:»«text| »«syntaxNumber|1.5»«syntaxPunctuation|,»«text| »«syntaxVariable|"ok"»«syntaxPunctuation|:»«text| »«syntaxNumber|true»«syntaxPunctuation|,»«text| »«syntaxVariable|"nil"»«syntaxPunctuation|:»«text| »«syntaxNumber|null»«syntaxPunctuation|,»«text| »«syntaxVariable|"arr"»«syntaxPunctuation|:»«text| »«syntaxPunctuation|[»«syntaxNumber|1»«syntaxPunctuation|,»«text| »«syntaxString|"a"»«syntaxPunctuation|],»«text| »«syntaxVariable|"o"»«syntaxPunctuation|:»«text| »«syntaxPunctuation|{»«text| »«syntaxVariable|"k"»«syntaxPunctuation|:»«text| »«syntaxString|"v"»«text| »«syntaxPunctuation|}»«text| »«syntaxPunctuation|}»',
	],
	diff: [
		"«syntaxComment|--- a/x»",
		"«syntaxComment|+++ b/x»",
		"«muted|@@ -1,2 +1,2 @@»",
		"«toolDiffRemoved|-old»",
		"«toolDiffAdded|+new»",
		"«text| ctx»",
	],
};

describe("TUI token colors per language", () => {
	beforeAll(async () => {
		await loadAllHighlightLanguages();
	});
	beforeEach(() => {
		setCapabilities({ images: null, trueColor: true, hyperlinks: false });
		initTheme("dark");
		markTheme();
	});
	afterEach(() => {
		resetCapabilitiesCache();
	});

	for (const lang of Object.keys(SAMPLES)) {
		it(`keeps the ${lang} token-to-theme-color mapping`, () => {
			expect(themeRoles(lang)).toEqual(EXPECTED[lang]);
		});
	}
});
