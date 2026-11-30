import assert from "node:assert/strict";
import { test } from "vitest";
import type { SingleResult } from "../../../../src/extensions/subagent/core/types.ts";
import {
	renderChainCall,
	renderChainResult,
	renderParallelCall,
	renderParallelResult,
	renderSingleCall,
	renderSingleResult,
} from "../../../../src/extensions/subagent/render/render-result.ts";
import { type Entry, renderSingle, renderTree } from "../../../../src/extensions/subagent/transcript/result.ts";
import type { Theme } from "../../../../src/modes/interactive/theme/theme.ts";

const tagTheme = {
	fg: (role: string, text: string) => `<${role}>${text}</${role}>`,
	bold: (text: string) => `*${text}*`,
} as unknown as Theme;

const mdTheme = new Proxy({} as Parameters<typeof renderSingleResult>[3] & object, {
	get: () => (t: string) => t,
});

const HAS_CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/;

function assertClean(lines: readonly string[], label: string): void {
	for (const line of lines) {
		assert.equal(HAS_CONTROL.test(line), false, `${label}: control byte in ${JSON.stringify(line)}`);
	}
}

function poisonedResult(over: Partial<SingleResult> = {}): SingleResult {
	return {
		agent: "worker\x1b]0;pwn\x07",
		agentSource: "project",
		task: "inspect \x1b[2J\x1b]52;c;QQ==\x07repo",
		exitCode: 1,
		stopReason: "error",
		errorMessage: "failed \x1b[31m\x1b]52;c;AA==\x07\x9b2Jhere",
		stderr: "stderr \x1bP1$r\x1b\\\x07boom",
		model: "fake\x1b[2Jmodel",
		messages: [
			{
				role: "assistant",
				content: [
					{
						type: "toolCall",
						id: "tc1",
						name: "bash",
						arguments: { command: "echo \x1b]52;c;BB==\x07\x1b[2Jhi" },
					},
					{
						type: "text",
						text: "output \x1b[2J\x1b]0;title\x07\x1bPbad\x1b\\\x9b31mclean",
					},
				],
			} as unknown as SingleResult["messages"][number],
		],
		usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, cost: 0.01, contextTokens: 15, turns: 1 },
		...over,
	};
}

// S02R0-019: render-result.ts sanitizes calls and single/chain/parallel results
test("S02R0-019: render-result call formatters strip terminal control sequences while keeping theme styling", () => {
	const single = renderSingleCall("agent\x1b[2J", "task \x1b]52;c;QQ==\x07ok", "project", tagTheme).render(120);
	const chain = renderChainCall([{ agent: "step\x1b]0;t\x07", task: "do \x1b[31mwork\x07" }], "user", tagTheme).render(
		120,
	);
	const parallel = renderParallelCall(
		[{ agent: "par\x9b2J", task: "run \x1bPdcs\x1b\\job" }],
		"both",
		tagTheme,
	).render(120);

	assertClean(single, "renderSingleCall");
	assertClean(chain, "renderChainCall");
	assertClean(parallel, "renderParallelCall");
	assert.ok(single.join("\n").includes("agent") && single.join("\n").includes("task ok"));
	assert.ok(single.join("\n").includes("<accent>"));
	assert.ok(!single.join("\n").includes("QQ=="));
});

test("S02R0-019: renderSingleResult, renderChainResult and renderParallelResult strip control sequences", () => {
	const failed = poisonedResult();
	const ok = poisonedResult({ exitCode: 0, stopReason: undefined, errorMessage: undefined, step: 1 });

	for (const expanded of [false, true]) {
		const sFail = renderSingleResult(failed, expanded, tagTheme, mdTheme).render(120);
		const sOk = renderSingleResult(ok, expanded, tagTheme, mdTheme).render(120);
		const cOut = renderChainResult([ok, { ...failed, step: 2 }], expanded, tagTheme, mdTheme).render(120);
		const pOut = renderParallelResult([ok, failed], expanded, tagTheme, mdTheme).render(120);

		assertClean(sFail, `renderSingleResult(failed, expanded=${expanded})`);
		assertClean(sOk, `renderSingleResult(ok, expanded=${expanded})`);
		assertClean(cOut, `renderChainResult(expanded=${expanded})`);
		assertClean(pOut, `renderParallelResult(expanded=${expanded})`);

		const all = [...sFail, ...sOk, ...cOut, ...pOut].join("\n");
		assert.ok(!all.includes("QQ==") && !all.includes("AA==") && !all.includes("BB=="), all);
		assert.ok(all.includes("worker") && all.includes("output clean"), all);
	}
});

// S02R3-9: transcript/result.ts sanitizes single and tree rendering (running, done, failed, expanded)
test("S02R3-9: transcript/result renderSingle and renderTree strip OSC/CSI/DCS/C1/C0 while preserving printable text", () => {
	const running = poisonedResult({ exitCode: -1, stopReason: undefined, errorMessage: undefined });
	const done = poisonedResult({ exitCode: 0, stopReason: undefined, errorMessage: undefined });
	const failed = poisonedResult();

	const entries: Entry[] = [
		{ r: running, state: "running", title: "step \x1b]52;c;CC==\x07run", step: 1 },
		{ r: done, state: "done", title: "step \x1b[2Jdone", step: 2 },
		{ r: failed, state: "failed", title: "step \x1bPdcs\x1b\\fail", step: 3 },
	];

	for (const expanded of [false, true]) {
		for (const e of entries) {
			const sLines = renderSingle(e, expanded, tagTheme, mdTheme).render(120);
			assertClean(sLines, `renderSingle(${e.state}, expanded=${expanded})`);
		}
		const chainLines = renderTree("chain", entries, expanded, tagTheme, mdTheme).render(120);
		const parLines = renderTree("parallel", entries, expanded, tagTheme, mdTheme).render(120);
		assertClean(chainLines, `renderTree(chain, expanded=${expanded})`);
		assertClean(parLines, `renderTree(parallel, expanded=${expanded})`);

		const joined = [...chainLines, ...parLines].join("\n");
		assert.ok(joined.includes("worker"), joined);
		assert.ok(joined.includes("output clean"), joined);
		assert.ok(joined.includes("failed here"), joined);
		assert.ok(joined.includes("echo hi"), joined);
		assert.ok(
			!joined.includes("QQ==") && !joined.includes("AA==") && !joined.includes("BB==") && !joined.includes("CC=="),
			joined,
		);
	}
});
