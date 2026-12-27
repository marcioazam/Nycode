import assert from "node:assert";
import { describe, it } from "node:test";
import type { Token, Tokens } from "marked";
import { parseMarkdown } from "../../../src/markdown/markdown-parser.ts";

const inlineTypes = (source: string): string[] => {
	const paragraph = parseMarkdown(source)[0] as Tokens.Paragraph;
	return (paragraph.tokens ?? []).map((token: Token) => token.type);
};

// CPU time, not wall time: the parser's own work. Wall time also counts the wait for a core, and on a loaded machine
// (a local gate at load ~74) best-of-three wall time reached 401 ms for a parse that takes ~70 ms of work.
const cpuMs = (run: () => void): number => {
	const start = process.cpuUsage();
	run();
	const used = process.cpuUsage(start);
	return (used.user + used.system) / 1000;
};

// Best of three runs: one run still carries JIT and GC noise, enough to hide a 10x ratio under an 8x bound.
const bestCpuMs = (source: string): number => {
	let best = Number.POSITIVE_INFINITY;
	for (let run = 0; run < 3; run++) {
		best = Math.min(
			best,
			cpuMs(() => parseMarkdown(source)),
		);
	}
	return best;
};

describe("emphasis parsing cost", () => {
	// Unclosed openers used to rescan the rest of the source each: 20k characters took over a second. Measured against a
	// text of the same length that closes its emphasis, in the same process, so the speed of the machine does not count (a
	// CI runner took 305 ms against a fixed bound of 300, for ~36 ms of work here): 1.7 to 2.6 times it, 60 with the defect.
	it("parses unclosed emphasis openers in near-linear time", () => {
		const unclosed = "**a* ".repeat(4000);
		const closed = "**a** *b* ".repeat(2000);
		for (const source of [closed, unclosed]) parseMarkdown(source.slice(0, 2000));
		assert.strictEqual(parseMarkdown(unclosed).length, 1);
		const reference = Math.max(bestCpuMs(closed), 5);
		const time = bestCpuMs(unclosed);
		assert.ok(time < reference * 8, `unclosed took ${time.toFixed(0)} ms of CPU against ${reference.toFixed(0)} ms`);
	});

	it("keeps parsing time linear when the input doubles", () => {
		const time = (repeat: number) => bestCpuMs("**a* ".repeat(repeat));
		time(500);
		// Floor at 5 ms: a sub-5 ms baseline is timer noise and makes the ratio flaky on loaded machines.
		const small = Math.max(time(4000), 5);
		const large = time(16000);
		assert.ok(large < small * 8, `4x input took ${large.toFixed(0)} ms against ${small.toFixed(0)} ms of CPU`);
	});

	// The emphasis window scan and the inline math `start` hook both once read the rest of the source at every text
	// position, so a long line with brackets but no emphasis or math was quadratic: 4x input took 8.7x (Node 24) to 14x
	// (Node 22) the time.
	it("keeps parsing time linear on a long line without emphasis or math", () => {
		const time = (repeat: number) => bestCpuMs("[x] ".repeat(repeat));
		time(500);
		const small = Math.max(time(4000), 5);
		const large = time(16000);
		assert.ok(large < small * 8, `4x input took ${large.toFixed(0)} ms against ${small.toFixed(0)} ms of CPU`);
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
