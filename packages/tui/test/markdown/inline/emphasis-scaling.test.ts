import assert from "node:assert";
import { describe, it } from "node:test";
import type { Token, Tokens } from "marked";
import { parseMarkdown } from "../../../src/markdown/markdown-parser.ts";

const inlineTypes = (source: string): string[] => {
	const paragraph = parseMarkdown(source)[0] as Tokens.Paragraph;
	return (paragraph.tokens ?? []).map((token: Token) => token.type);
};

describe("emphasis parsing cost", () => {
	// Unclosed openers used to rescan the rest of the source each: 20k characters took over a second.
	it("parses unclosed emphasis openers in near-linear time", () => {
		const source = "**a* ".repeat(4000);
		parseMarkdown(source.slice(0, 2000));
		// Best of three: a loaded machine slows single runs, never all of them.
		let best = Number.POSITIVE_INFINITY;
		for (let run = 0; run < 3; run++) {
			const start = performance.now();
			assert.strictEqual(parseMarkdown(source).length, 1);
			best = Math.min(best, performance.now() - start);
		}
		assert.ok(best < 300, `20k characters took ${best.toFixed(0)} ms`);
	});

	it("keeps parsing time linear when the input doubles", () => {
		const time = (repeat: number) => {
			const start = performance.now();
			parseMarkdown("**a* ".repeat(repeat));
			return performance.now() - start;
		};
		time(500);
		// Floor at 5 ms: a sub-5 ms baseline is timer noise and makes the ratio flaky on loaded machines.
		const small = Math.max(time(4000), 5);
		const large = time(16000);
		assert.ok(large < small * 8, `4x input took ${large.toFixed(0)} ms against ${small.toFixed(0)} ms`);
	});

	it("still closes emphasis that spans many ordinary delimiter runs", () => {
		assert.deepStrictEqual(inlineTypes(`**${"x *y* ".repeat(20)}z**`), ["strong"]);
		assert.deepStrictEqual(inlineTypes("a *b **c** d* e"), ["text", "em", "text"]);
	});

	// Documented bound: an opener whose closer is more than 64 delimiter runs away stays text.
	it("leaves an opener as text when its closer is beyond 64 delimiter runs", () => {
		const types = inlineTypes(`**${"x *y* ".repeat(40)}z**`);
		assert.ok(!types.includes("strong"), types.join(","));
	});
});
