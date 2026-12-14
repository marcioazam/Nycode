// Manual compaction over RPC (`compact`, docs/rpc-commands.md#compact): the summary is a model request the fake
// provider answers, recognised by its prompt; the next agent request carries it instead of the summarized history.
import { readFileSync } from "node:fs";
import { describe, expect } from "vitest";
import { httpError, lastUserText, reply, userTexts } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";
import {
	answerSummaries,
	dataOf,
	isSummaryRequest,
	lastHistory,
	SCRIPTED_SUMMARY,
	sessionFileOf,
	sessionTest as test,
} from "./session-helpers.ts";

// Small keep budget: three ~40-token prompts leave the first two to be summarized.
const KEEP_SMALL = { compaction: { keepRecentTokens: 50 } };
const PROMPTS = ["alpha question ".repeat(10), "beta question ".repeat(10), "gamma question ".repeat(10)];

describe.concurrent("manual compaction", () => {
	test("compact summarizes the old turns with a model request; the next request carries the summary and the recent turn", async ({
		llm,
		box,
	}) => {
		box.setSettings(KEEP_SMALL);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("A1 ".repeat(40)), reply("B1 ".repeat(40)), reply("C1 ".repeat(40)), reply("AFTER-COMPACT"));
		const rpc = startRpc(box);
		try {
			for (const prompt of PROMPTS) await rpc.prompt(prompt);
			const from = rpc.proc.records.length;
			const response = await rpc.request({ type: "compact" }, 60_000);
			expect(response).toMatchObject({ command: "compact", success: true });
			const result = dataOf(response);
			expect(result.summary).toBe(SCRIPTED_SUMMARY);
			expect(typeof result.firstKeptEntryId).toBe("string");
			expect(result.tokensBefore).toBeGreaterThan(0);

			const events = rpc.proc.records.slice(from).filter((r) => String(r.type).startsWith("compaction_"));
			expect(events).toMatchObject([
				{ type: "compaction_start", reason: "manual" },
				{ type: "compaction_end", reason: "manual", aborted: false, result: { summary: SCRIPTED_SUMMARY } },
			]);
			const summaryRequests = llm.requests.filter(isSummaryRequest);
			expect(summaryRequests).toHaveLength(1);

			await rpc.prompt("delta follow-up");
			const history = lastHistory(llm);
			expect(history[0]).toContain("compacted into the following summary");
			expect(history[0]).toContain("SCRIPTED-SUMMARY-TEXT");
			expect(history.at(-1)).toBe("delta follow-up");
			expect(history.join("\n")).not.toContain("alpha question");
			expect(history).toContain(PROMPTS[2]);

			// The original entries stay in the file next to the new compaction entry.
			const file = readFileSync(await sessionFileOf(rpc), "utf8");
			expect(file).toContain("alpha question");
			expect(file).toContain('"type":"compaction"');
			expect(file).toContain(`"firstKeptEntryId":"${String(result.firstKeptEntryId)}"`);
		} finally {
			await rpc.close();
		}
	});

	test("customInstructions reach the summary request", async ({ llm, box }) => {
		box.setSettings(KEEP_SMALL);
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("A1 ".repeat(40)), reply("B1 ".repeat(40)), reply("C1 ".repeat(40)));
		const rpc = startRpc(box);
		try {
			for (const prompt of PROMPTS) await rpc.prompt(prompt);
			const response = await rpc.request({ type: "compact", customInstructions: "FOCUS-ON-THE-CODEC" }, 60_000);
			expect(response).toMatchObject({ success: true });
			const [request] = llm.requests.filter(isSummaryRequest);
			expect(request && lastUserText(request)).toContain("FOCUS-ON-THE-CODEC");
		} finally {
			await rpc.close();
		}
	});

	test("a session that is empty or too small to compact fails with a message, emits the failure event and sends no model request", async ({
		llm,
		box,
	}) => {
		const rpc = startRpc(box);
		try {
			const empty = await rpc.request({ type: "compact" });
			expect(empty).toMatchObject({
				command: "compact",
				success: false,
				error: "Nothing to compact (session too small)",
			});

			llm.script(reply("SMALL-REPLY"));
			await rpc.prompt("a small conversation");
			const from = rpc.proc.records.length;
			const small = await rpc.request({ type: "compact" });
			expect(small).toMatchObject({ success: false, error: "Nothing to compact (session too small)" });
			const end = rpc.proc.records.slice(from).find((r) => r.type === "compaction_end");
			expect(end).toMatchObject({
				reason: "manual",
				aborted: false,
				errorMessage: "Compaction failed: Nothing to compact (session too small)",
			});
			expect(llm.requests.filter(isSummaryRequest)).toHaveLength(0);
			expect(llm.turns()).toHaveLength(1);
		} finally {
			await rpc.close();
		}
	});

	test("a provider error on the summary request fails the command and keeps the whole history for the next request", async ({
		llm,
		box,
	}) => {
		box.setSettings({
			...KEEP_SMALL,
			compaction: { keepRecentTokens: 50, algorithmicFallback: false },
			...NO_RECOVERY,
		});
		answerSummaries(llm, httpError(500, "E2E-SUMMARY-BROKE"));
		llm.script(reply("A1 ".repeat(40)), reply("B1 ".repeat(40)), reply("C1 ".repeat(40)), reply("STILL-FINE"));
		const rpc = startRpc(box);
		try {
			for (const prompt of PROMPTS) await rpc.prompt(prompt);
			const from = rpc.proc.records.length;
			const response = await rpc.request({ type: "compact" }, 60_000);
			expect(response).toMatchObject({ command: "compact", success: false });
			expect(String(response.error)).toContain("E2E-SUMMARY-BROKE");
			const end = rpc.proc.records.slice(from).find((r) => r.type === "compaction_end");
			expect(end).toMatchObject({ aborted: false });
			expect(String((end as { errorMessage?: unknown }).errorMessage)).toContain("Compaction failed");

			await rpc.prompt("delta after the failure");
			expect(lastHistory(llm)).toEqual([...PROMPTS, "delta after the failure"]);
			const last = llm.turns().at(-1);
			expect(last && userTexts(last).join("\n")).not.toContain("compacted into the following summary");
		} finally {
			await rpc.close();
		}
	});
});
