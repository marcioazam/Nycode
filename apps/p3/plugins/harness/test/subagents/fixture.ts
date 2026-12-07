// The shared setup of the subagents' part's tests: a temporary `folder` per case (the gates released and the
// harness closed after it), `start` loading the harness holding `held` beside the stand-ins (`stubs.ts`), and the
// helpers over what the scripted logins received: `requests`, `seen`, `statuses`, `reported` (an answer the agent
// got once, then idle), `waiting` (follow-ups held), `heldOrQueued`, `started`; `spawn` and `on` write the tool's
// script steps, `testTool` and `blocking` make tools, `fork` a top-level branch. Importing this module registers
// the hooks; `folder` is the current case's.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "node:test";
import { BACKGROUND_CONTEXT as context, obj } from "@nycode/p3/v1";
import { defineTool, type OpenHarness } from "@nycode/p3/v1/worker";
import { eventually } from "../../../../test/until.ts";
import type { HarnessTool } from "../../../things/contract.worker.ts";
import { Subagents } from "../../roster.ts";
import { calls, type Extra, type Harnessed, type Holding, harnessed, type Step, sessionRow } from "../stubs.ts";

/** A spawn of `reader` with `message`, and `more` fields. */
export function spawn(when: string, message: string, more: object = {}): Step {
	return calls(when, "subagent", { action: "spawn", name: "reader", message, ...more });
}

/** The action `action` on `reader`, with `more` fields. */
export function on(when: string, action: string, more: object = {}): Step {
	return calls(when, "subagent", { action, name: "reader", ...more });
}

/** A tool that answers `ran <name>`, a `main` one with `scope`. */
export function testTool(name: string, scope?: "main"): HarnessTool {
	const tool = defineTool({
		name,
		description: `The test tool ${name}`,
		parameters: obj({}),
		execute: async () => ({ output: [{ type: "text", text: `ran ${name}` }] }),
	});
	return scope === undefined ? tool : { ...tool, scope };
}

/**
 * A tool `block` that ignores its abort until `release` resolves: `reached` once it runs, `aborted` once its call is
 * aborted.
 */
export function blocking() {
	const reached = Promise.withResolvers<void>();
	const aborted = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	const tool: HarnessTool = defineTool({
		name: "block",
		description: "Blocks until released",
		parameters: obj({}),
		execute: async (_args, _api, context) => {
			context.abortSignal?.addEventListener("abort", () => aborted.resolve());
			reached.resolve();
			await release.promise;
			return { output: [{ type: "text", text: "released" }] };
		},
	});
	return { tool, reached, aborted, release };
}

/** A top-level branch of the root conversation, forked at its first entry. */
export async function fork(open: OpenHarness) {
	const root = await open.durable.root(context);
	const entry = (await root.entries({}, 1, undefined, context)).items[0];
	assert.ok(entry !== undefined);
	return root.fork(entry.id, { ownership: { kind: "ownerless" } }, context);
}

export let folder: string;
let loaded: Harnessed | undefined;

/** Adopts `harness` as the case's loaded one (closed after the case), for a load `start` cannot do. */
export function adopt(harness: Harnessed): void {
	loaded = harness;
}

beforeEach(async () => {
	folder = await realpath(await mkdtemp(join(tmpdir(), "p3-subagents-")));
});

afterEach(async () => {
	// A case that waits on a gate releases it, also when it failed.
	for (const gate of ["gate", "gate2", "parent-gate"]) await writeFile(join(folder, gate), "");
	await loaded?.t.close(context);
	loaded = undefined;
	await rm(folder, { recursive: true, force: true });
});

/** Loads the harness holding `held`, with the `extras` parts. */
export async function start(held: Holding[], extras: Extra[] = []): Promise<Harnessed> {
	loaded = await harnessed(sessionRow("s1", folder), held, context, extras);
	return loaded;
}

/** What the scripted logins received so far. */
export function requests() {
	assert.ok(loaded !== undefined);
	return loaded.control.requests;
}

/** The last text of the first request answering `when` (a tool's result the model got). */
export function seen(when: (last: string) => boolean): string {
	const found = requests().find(({ last }) => when(last));
	assert.ok(
		found !== undefined,
		`no request matched: ${requests()
			.map(({ last }) => last)
			.join(" | ")}`,
	);
	return found.last;
}

/** The JSON results of the status calls, in order. */
export function statuses(): unknown[] {
	return requests()
		.filter(({ last }) => last.startsWith('{"subagents"'))
		.map(({ last }) => JSON.parse(last));
}

/** Waits until the agent got the report `text` once, then until the session is idle. */
export async function reported(text: string): Promise<void> {
	await eventually(
		() => requests().filter(({ last }) => last === text).length,
		(count) => count === 1,
	).catch((error: unknown) => {
		// What the model got instead says where the script went.
		throw new Error(
			`${String(error)}; the requests: ${requests()
				.map(({ last }) => last)
				.join(" | ")}`,
		);
	});
	assert.ok(loaded !== undefined);
	await (await loaded.harness()).durable.waitForIdle(context);
}

/** Waits until `count` follow-ups to `reader` wait for its current answer. */
export async function waiting(count: number): Promise<void> {
	assert.ok(loaded !== undefined);
	const { durable } = await loaded.harness();
	await eventually(
		async () => (await durable.snapshot(Subagents, context))?.agents.reader?.followUps.length,
		(length) => length === count,
	);
}

/**
 * Waits until a message of generation 1 is held back by a pending stop (its reporter waits) or admitted to the
 * subagent (queued or placed).
 */
export async function heldOrQueued(durable: Awaited<ReturnType<Harnessed["harness"]>>["durable"]): Promise<void> {
	await eventually(
		() => durable.inspect(context),
		({ tasks, submissions }) =>
			tasks.some(({ record, state }) => record.kind === "harness.subagent-reporter" && state.kind === "waiting") ||
			submissions.some((each) => each.requestId?.endsWith(":1") === true),
	);
}

/** Waits until the bash call of a subagent's first step started. */
export async function started(): Promise<void> {
	await eventually(() => existsSync(join(folder, "started")), Boolean);
}
