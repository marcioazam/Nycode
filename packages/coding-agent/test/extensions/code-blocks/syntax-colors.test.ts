import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blockRoles, SAMPLES } from "../../syntax-highlight/color-samples.ts";

// Which One Dark role each token kind gets in code blocks (`hljsToAnsi`), per common language. Pinned so a
// highlight.js upgrade shows which colors moved; «role|text» runs, `+i` is italic, adjacent same-role runs merged.
const EXPECTED: Record<string, string[]> = {
	typescript: [
		'«keyword|import»«text| { a } »«keyword|from»«text| »«string|"x"»«text|;»',
		"«comment+i|// note»",
		"«keyword|export»«text| »«keyword|interface»«text| »«type|Foo»«text| »«keyword|extends»«text| »«type|Bar»«text| { »«variable|n»«text|: »«type|number»«text| }»",
		"«keyword|class»«text| »«type|Pessoa»«text| »«keyword|extends»«text| »«type|Base»«text| {»",
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"«text|  »«keyword|private»«text| »«variable|x»«text|: »«type|string»«text| = »«string|`a»«subst|${»«variable|1»«subst|}»«string|`»«text|;»",
		"«text|  »«keyword|async»«text| »«function|run»«text|(»«variable|p»«text|: »«type|Foo»«text|): »«type|Promise»«text|<»«type|void»«text|> { »«keyword|return»«text| »«type|this»«text|.»«function|go»«text|(»«string|/ab+/g»«text|, »«literal|true»«text|, »«literal|null»«text|) }»",
		"«text|}»",
		"«keyword|function»«text| »«function|soma»«text|(»«variable|a»«text|: »«type|number»«text|, b = »«variable|2»«text|) { »«keyword|const»«text| t = [»«variable|1»«text|, »«variable|0x10»«text|]; »«keyword|return»«text| a + b }»",
	],
	python: [
		"«function|@deco»",
		"«keyword|class»«text| »«type|A»«text|(»«type|B»«text|):»",
		"«text|    »«keyword|def»«text| »«function|f»«text|(self, x: »«type|int»«text| = »«variable|1»«text|) -> »«type|str»«text|:»",
		'«text|        »«string|"""doc"""»',
		'«text|        s = »«string|f"a»«subst|{x}»«string|"»«text|  »«comment+i|# nota»',
		"«text|        »«keyword|return»«text| »«type|len»«text|(s) + »«variable|2.5»«text| »«keyword|if»«text| »«literal|None»«text| »«keyword|else»«text| »«literal|True»",
	],
	bash: [
		"«function|npm»«text| install »«variable|--save-dev»«text| typescript»",
		'«text|FOO=1 »«function|make»«text| »«variable|-j4»«text| | »«function|grep»«text| »«string|"ok"»«text| »«comment+i|# c»',
		'«keyword|if»«text| [ »«variable|-f»«text| »«string|"»«variable|$HOME»«string|/x"»«text| ]; »«keyword|then»«text| »«type|echo»«text| $(»«type|date»«text|); »«keyword|fi»',
		// biome-ignore lint/suspicious/noTemplateCurlyInString: the sample is source code that contains a template placeholder
		"«keyword|for»«text| i »«keyword|in»«text| 1 2; »«keyword|do»«text| »«type|echo»«text| »«variable|${i}»«text|; »«keyword|done»",
	],
	json: [
		'«text|{ »«variable|"name"»«text|: »«string|"x"»«text|, »«variable|"n"»«text|: »«variable|1.5»«text|, »«variable|"ok"»«text|: »«literal|true»«text|, »«variable|"nil"»«text|: »«literal|null»«text|, »«variable|"arr"»«text|: [»«variable|1»«text|, »«string|"a"»«text|], »«variable|"o"»«text|: { »«variable|"k"»«text|: »«string|"v"»«text| } }»',
	],
	diff: [
		"«comment+i|--- a/x»",
		"«comment+i|+++ b/x»",
		"«function|@@ -1,2 +1,2 @@»",
		"«subst|-old»",
		"«string|+new»",
		"«text| ctx»",
	],
};

describe("code-block token colors per language", () => {
	beforeEach(() => {
		vi.stubEnv("TERM", "xterm-256color");
	});
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	for (const lang of Object.keys(SAMPLES)) {
		it(`keeps the ${lang} token-to-palette-color mapping`, () => {
			expect(blockRoles(lang)).toEqual(EXPECTED[lang]);
		});
	}
});
