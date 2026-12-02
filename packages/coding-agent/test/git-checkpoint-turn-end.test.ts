// K05: an end-of-run checkpoint tells the agent's edits from manual edits made between runs, and /rewind offers to keep them.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "vitest";
import * as ckpt from "../src/extensions/git-checkpoint/checkpoints.ts";
import { choice, real } from "./harness/git-checkpoint/rewind/real-session.ts";

type Session = Awaited<ReturnType<typeof real>>;

/** Runs u1 (edits a.txt and b.txt), a manual edit of b.txt, then u2 (edits a.txt). */
async function twoRunsWithManualEdit(): Promise<Session> {
	const s = await real();
	writeFileSync(join(s.work, "a.txt"), "a0");
	writeFileSync(join(s.work, "b.txt"), "b0");
	await s.run("u1", async () => {
		await s.edit("a.txt", "a1");
		await s.edit("b.txt", "b1");
	});
	await s.fire("agent_end");
	writeFileSync(join(s.work, "b.txt"), "b-manual");
	await s.run("u2", async () => {
		await s.edit("a.txt", "a2");
	});
	await s.fire("agent_end");
	return s;
}

/** /rewind to the oldest checkpoint (code only); `keep` answers the manual-edit question. */
async function rewindToFirst(s: Session, keep: string | undefined): Promise<string[]> {
	const asked: string[] = [];
	s.ctx.ui.select = async (title: string, options: string[]) => {
		if (title === "Voltar para:") return options[options.length - 1];
		if (title.startsWith("Voltar para “")) return choice("code");
		asked.push(title);
		return keep;
	};
	s.ctx.navigateTree = async () => ({ cancelled: false });
	await s.commands.get("rewind").handler("", s.ctx);
	return asked;
}

test("agent_end records the end snapshot on the run's checkpoint, still one checkpoint per run", async () => {
	const s = await twoRunsWithManualEdit();
	const latest = new Map<string, ckpt.Checkpoint>();
	for (const e of s.appended) latest.set(e.data.entryId, e.data);
	assert.equal(latest.size, 2);
	assert.ok(latest.get("u1")?.endRef, "u1 has an end ref");
	assert.ok(latest.get("u2")?.endRef, "u2 has an end ref");
	assert.notEqual(latest.get("u1")?.endRef, latest.get("u1")?.ref);
});

test("rewind to before run 1 with keep: the agent's files go back, the manual edit stays and is listed", async () => {
	const s = await twoRunsWithManualEdit();
	const asked = await rewindToFirst(s, ckpt.KEEP_MANUAL_EDITS);
	assert.equal(s.read("a.txt"), "a0");
	assert.equal(s.read("b.txt"), "b-manual");
	assert.equal(asked.length, 1);
	assert.ok(asked[0]?.includes("b.txt"));
	assert.ok(!asked[0]?.includes("a.txt"));
});

test("rewind without keeping the manual edit restores everything", async () => {
	const s = await twoRunsWithManualEdit();
	await rewindToFirst(s, ckpt.DISCARD_MANUAL_EDITS);
	assert.equal(s.read("a.txt"), "a0");
	assert.equal(s.read("b.txt"), "b0");
});

test("no manual edit between the runs: no question", async () => {
	const s = await real();
	writeFileSync(join(s.work, "a.txt"), "a0");
	await s.run("u1", async () => s.edit("a.txt", "a1"));
	await s.fire("agent_end");
	await s.run("u2", async () => s.edit("a.txt", "a2"));
	await s.fire("agent_end");
	const asked = await rewindToFirst(s, ckpt.KEEP_MANUAL_EDITS);
	assert.deepEqual(asked, []);
	assert.equal(s.read("a.txt"), "a0");
});
