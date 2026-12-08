// Pending makes (`pending-makes.ts`, target §4, §8, §23): a make is two persisted jobs. A crash while `making` waits
// leaves its `making` job cut off: the next start abandons it and runs its kind's `deleted` (for a workspace made with
// a fixed thing, each part's: the workspace kind's and the fixed thing's); a reload of the things plugin meanwhile does
// the same, and the make makes nothing. A crash after the commit leaves its `made` job: the next start runs `made`
// again. A failing `made` is tried again with backoff, its attempts and last error kept in its state (`madePending`);
// it waits while its kind's plugin is gone and runs once it is back, and waits too, reported, while the kind's code
// can't read its stored input, until code that can is back; a removal of the thing before its `made` succeeded aborts
// it, and its hook never starts after the thing went. A making job whose start is refused leaves nothing behind. A
// workspace kind's `made` runs the same way, with the new workspace and its parent and no input: after the commit,
// again after a throw and after a crash, never for a refused make, ended by the workspace's removal, an archive of its
// subtree waiting for it.

import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, it, type TestContext } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	defineFacet,
	obj,
	type Reference,
	str,
	until,
	untilAborted,
} from "@earendil-works/p4/v1";
import { eventually } from "../../../../../test/until.ts";
import { ThingsStore, WorkspaceKinds } from "../../../contract.server.ts";
import type { Source } from "../../../contract.ts";
import type { WorkspaceHooks } from "../../../kinds/hooks.ts";
import { defineThing } from "../../../kinds/kind.ts";
import { thingServer, workspaceServer } from "../../../kinds/serving/thing-server.ts";
import { PendingMakesRun } from "../../../store/jobs/pending-makes.ts";
import { TreeWrites } from "../../../store/tree.ts";
import { defineWorkspace } from "../../../workspaces/workspace.ts";
import { FIXED, FIXED_FACET, MADE, resetFixed, Seeded, TestStudio } from "../../kinds/kinds.ts";
import { type World, world } from "../../world/world.ts";

const BY: Source = { kind: "plugin", plugin: "test" };

let w: World;
let store: Reference<typeof ThingsStore>;
let nycode: string;

/** The things store and Nycode of `on`. */
async function open(on: World): Promise<void> {
	w = on;
	store = await w.host.get(ThingsStore, {}, context);
	nycode = (await store.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
}

beforeEach(async () => {
	await open(await world(context));
	MADE.making.length = 0;
	MADE.made.length = 0;
	MADE.deleted.length = 0;
	MADE.madeFails = 0;
	MADE.calls = 0;
	MADE.gate = undefined;
	MADE.madeGate = undefined;
});

afterEach(() => w.close(context));

/** Stops the world and opens one on its file (a restart); the first is closed with the case. */
async function restart(t: TestContext, more: Parameters<typeof world>[1] = []): Promise<void> {
	const first = w;
	await first.stop(context);
	await open(await world(context, more, { at: first.path }));
	const second = w;
	t.after(() => first.close(context));
	w = second;
}

/** A seeded thing made in Nycode by server code. */
const _seeded = (text = "") =>
	store.make({ kind: Seeded.name, name: "s", workspace: nycode, input: { text }, by: BY }, context);

describe("a workspace kind's `made`", () => {
	/** A world with the fixed things' fixtures (the studio's `made` among them), `FIXED` reset. */
	async function studioWorld(): Promise<void> {
		await w.close(context);
		await open(await world(context, [FIXED_FACET]));
		await until(await w.host.registry(WorkspaceKinds, context), (kinds) => kinds.has(TestStudio.name), context);
		resetFixed();
	}

	/** A studio made in `parent` by server code. */
	const studio = (parent: string) =>
		store.makeWorkspace({ kind: TestStudio.name, name: "Studio", workspace: parent, input: {}, by: BY }, context);

	/** What the studio `made` in `parent` must get, whole: the new workspace (as `thing` too), its parent, its maker. */
	const madeOf = (made: string, parent: string) => [{ thing: made, workspace: made, parent, by: BY }];

	it("runs after the commit, with the new workspace and its parent and no input", async () => {
		await studioWorld();
		const made = await studio(nycode);
		await eventually(
			() => FIXED.studioMade.length,
			(n) => n > 0,
		);
		// The whole argument: no input, nothing else.
		assert.deepEqual(FIXED.studioMade, madeOf(made, nycode));
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
	});

	it("is tried again after a throw, its attempts kept meanwhile", async () => {
		await studioWorld();
		FIXED.studioMadeFails = 1;
		const made = await studio(nycode);
		await eventually(
			() => store.madePending.value.map(({ thing, attempts }) => `${thing} ${attempts}`),
			(pending) => pending.join() === `${made} 1`,
		);
		await eventually(
			() => FIXED.studioMade.length,
			(n) => n > 0,
		);
		// The whole argument: no input, nothing else.
		assert.deepEqual(FIXED.studioMade, madeOf(made, nycode));
	});

	it("runs again at the next start after a crash cut it off", async (t) => {
		await studioWorld();
		FIXED.studioMadeGate = new Promise<void>(() => {});
		const made = await studio(nycode);
		await eventually(
			() => store.madePending.value.map(({ thing }) => thing),
			(pending) => pending.join() === made,
		);
		FIXED.studioMadeGate = undefined;
		await restart(t, [FIXED_FACET]);
		await eventually(
			() => FIXED.studioMade.length,
			(n) => n > 0,
		);
		// The whole argument: no input, nothing else.
		assert.deepEqual(FIXED.studioMade, madeOf(made, nycode));
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
	});

	it("never runs for a refused make", async () => {
		await studioWorld();
		const leaf = await store.makeWorkspace(
			{ kind: "test.leaf", name: "Leaf", workspace: nycode, input: {}, by: BY },
			context,
		);
		// A leaf holds no workspaces: refused in the commit, after the studio's `making` ran.
		await assert.rejects(studio(leaf), /holds no workspaces/);
		assert.equal(w.runs("things.made"), 0);
		assert.deepEqual(FIXED.studioMade, []);
	});

	it("ends when the workspace is removed, and holds an archive of its subtree back until it ran", async () => {
		await studioWorld();
		const gate = Promise.withResolvers<void>();
		FIXED.studioMadeGate = gate.promise;
		const team = await store.makeWorkspace(
			{ kind: "things.plain", name: "Team", workspace: nycode, input: {}, by: BY },
			context,
		);
		const made = await studio(team);
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 1,
		);
		// Its hook runs in the new workspace: archiving it, or the team above it, waits ("still being set up").
		for (const [parent, thing] of [
			[team, made],
			[nycode, team],
		] as const) {
			await assert.rejects(store.setArchived({ parent, thing, archived: true }, context), /still being made/);
		}
		// Removed while its `made` waits: the run ends, its hook never completes.
		await store.removeWorkspace({ workspace: made }, context);
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
		gate.resolve();
		assert.deepEqual(FIXED.studioMade, []);
	});
	/** A workspace kind of its own (`test.after`), its `made` given per case. */
	const After = defineWorkspace("test.after", { input: obj({}), leaf: false, makers: "people" });

	/** A world serving `After` with `made`; answers its root and a make of `kind` in `parent` by server code. */
	async function afterWorld(made: NonNullable<WorkspaceHooks<unknown>["made"]>) {
		await w.close(context);
		await open(
			await world(context, [
				{ name: "test-after", facet: defineFacet((host) => workspaceServer(host, After, { made })) },
			]),
		);
		await until(await w.host.registry(WorkspaceKinds, context), (kinds) => kinds.has(After.name), context);
		const make = (kind: string, parent: string) =>
			store.makeWorkspace({ kind, name: "x", workspace: parent, input: {}, by: BY }, context);
		return make;
	}

	// Astra, ERNDL-1408 round 1.
	it("a removal answers after its workspace's running `made` was told: a hook that heeds its signal sends nothing", async () => {
		const started = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const ended = Promise.withResolvers<void>();
		const sent: string[] = [];
		const make = await afterWorld(async ({ workspace }, ctx) => {
			started.resolve();
			try {
				await Promise.race([gate.promise, untilAborted(ctx)]);
				ctx.abortSignal?.throwIfAborted();
				sent.push(workspace);
			} finally {
				ended.resolve();
			}
		});
		const subject = await make(After.name, nycode);
		await started.promise;
		// Children whose lines the sweep clears after the cut: the cut alone must end the job.
		for (let i = 0; i < 8; i++) await make("things.plain", subject);
		await store.removeWorkspace({ workspace: subject }, context);
		assert.ok(!w.rows("workspaces").some((row) => row.workspace === subject));
		gate.resolve();
		await ended.promise;
		assert.deepEqual(sent, []);
	});

	// Astra, ERNDL-1408 round 1.
	it("a `made` waiting for its plugin never starts for a workspace below a removed one, its line not swept yet", async (t) => {
		const sent: string[] = [];
		let fails = true;
		const make = await afterWorld(async ({ workspace }) => {
			if (fails) throw new Error("tried again later");
			sent.push(workspace);
		});
		const team = await make("things.plain", nycode);
		const child = await make(After.name, team);
		await eventually(
			() => store.madePending.value[0]?.attempts,
			(attempts) => attempts === 1,
		);
		// Its plugin goes: the next try waits for it.
		await w.reload(
			"test-after",
			context,
			defineFacet(() => {}),
		);
		await eventually(
			() => w.count("things.made.waits"),
			(n) => n === 1,
		);
		// The sweep held (each clear refused): the child's line stays on disk below Team's cut line.
		t.mock.method(console, "error", () => {});
		const sweep = t.mock.method(TreeWrites.prototype, "clear", async () => {
			throw new Error("the sweep tries again later");
		});
		await store.removeWorkspace({ workspace: team }, context);
		assert.ok(w.rows("workspaces").some((row) => row.workspace === child));
		fails = false;
		await w.reload(
			"test-after",
			context,
			defineFacet((host) =>
				workspaceServer(host, After, { made: async ({ workspace }) => void sent.push(workspace) }),
			),
		);
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
		sweep.mock.restore();
		assert.deepEqual(sent, []);
	});

	// Astra, ERNDL-1408 round 1.
	it("stores no workspace input; a thing kind of the same name never runs its `made`; the workspace kind's next code does", async () => {
		const name = "test.samename";
		const First = defineWorkspace(name, { input: obj({ address: str() }), leaf: false, makers: "people" });
		const Upgraded = defineWorkspace(name, { input: obj({ revision: str() }), leaf: false, makers: "people" });
		const Other = defineThing(name, {
			version: 1,
			ticks: { ok: { label: { namespace: "test", key: "ok", params: [] } } },
		});
		const seen: unknown[] = [];
		await w.close(context);
		const first = defineFacet((host) =>
			workspaceServer(host, First, {
				made: async () => {
					throw new Error("waits for the next registration");
				},
			}),
		);
		await open(await world(context, [{ name: "test-samename", facet: first }]));
		await until(await w.host.registry(WorkspaceKinds, context), (kinds) => kinds.has(name), context);
		const marker = "UNIQUE_INPUT_NOT_FOR_MADE";
		const made = await store.makeWorkspace(
			{ kind: name, workspace: nycode, name: "x", input: { address: marker }, by: BY },
			context,
		);
		await eventually(
			() => store.madePending.value[0]?.attempts,
			(n) => n === 1,
		);
		// On disk, the pending `made` says what it is of and nothing of the workspace's input.
		const db = new DatabaseSync(w.path, { readOnly: true });
		const rows = db
			.prepare(
				"SELECT r.content FROM chord_revisions r JOIN chord_documents d ON d.id = r.document_id WHERE d.namespace = 'chord.jobs' AND d.kind = 'things.made'",
			)
			.all();
		db.close();
		assert.ok(rows.length > 0);
		for (const row of rows) {
			const record = JSON.parse(String(row.content)) as { args: { thing: string; made: unknown } };
			assert.equal(record.args.thing, made);
			assert.deepEqual(record.args.made, { of: "workspace" });
		}
		// A thing kind of the same name registered in its place: the workspace's `made` waits, never runs there.
		await w.reload(
			"test-samename",
			context,
			defineFacet((host) =>
				thingServer(host, Other, { implement: () => ({}), made: async (args) => void seen.push(args) }),
			),
		);
		await eventually(
			() => w.count("things.made.waits"),
			(n) => n > 0,
		);
		assert.deepEqual([seen, store.madePending.value[0]?.thing], [[], made]);
		// The workspace kind back with another input: it runs there, with no input.
		await w.reload(
			"test-samename",
			context,
			defineFacet((host) => workspaceServer(host, Upgraded, { made: async (args) => void seen.push(args) })),
		);
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
		assert.deepEqual(seen, [{ thing: made, workspace: made, parent: nycode, by: BY }]);
	});
	// Astra, ERNDL-1408 round 1: the cut's abort lost to a crash, the run comes back at the next start.
	it("a `made` rerun at the next start never runs for a workspace below a removed one, its line not swept yet", async (t) => {
		const sent: string[] = [];
		let fails = true;
		const made = async ({ workspace }: { readonly workspace: string }) => {
			if (fails) throw new Error("tried again later");
			sent.push(workspace);
		};
		const make = await afterWorld(made);
		const team = await make("things.plain", nycode);
		const child = await make(After.name, team);
		await eventually(
			() => store.madePending.value[0]?.attempts,
			(attempts) => attempts === 1,
		);
		// The removal commits its cut, and the process ends before the cut's abort (held here); the sweep held too.
		t.mock.method(PendingMakesRun.prototype, "cut", async () => {});
		t.mock.method(console, "error", () => {});
		t.mock.method(TreeWrites.prototype, "clear", async () => {
			throw new Error("the sweep tries again later");
		});
		await store.removeWorkspace({ workspace: team }, context);
		fails = false;
		await restart(t, [{ name: "test-after", facet: defineFacet((host) => workspaceServer(host, After, { made })) }]);
		assert.ok(w.rows("workspaces").some((row) => row.workspace === child));
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
		assert.deepEqual(sent, []);
	});
	/**
	 * A world whose workspace kind's `made` heeds its signal at once, then holds a resource until `close` opens (an
	 * outstanding call); answers A (of that kind) and B (plain), both in Nycode, and when the hook was told.
	 */
	async function closingWorld(close: Promise<void>) {
		const started = Promise.withResolvers<void>();
		const told = Promise.withResolvers<void>();
		const make = await afterWorld(async (_made, ctx) => {
			started.resolve();
			await untilAborted(ctx).catch(() => {});
			told.resolve();
			await close;
		});
		const a = await make(After.name, nycode);
		const b = await make("things.plain", nycode);
		await started.promise;
		return { a, b, told: told.promise };
	}

	// Astra, ERNDL-1408 round 1 recheck.
	it("a removal answers once the abort reached its workspace's running `made`, not when the hook's cleanup ends", async () => {
		const close = Promise.withResolvers<void>();
		const { a, told } = await closingWorld(close.promise);
		try {
			await store.removeWorkspace({ workspace: a }, context);
			await told;
		} finally {
			close.resolve();
		}
		// The aborted run ends once its hook does.
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
	});

	// Astra, ERNDL-1408 round 1 recheck.
	it("removing an unrelated workspace never waits for another workspace's `made`", async () => {
		const close = Promise.withResolvers<void>();
		const { a, b, told } = await closingWorld(close.promise);
		try {
			await store.removeWorkspace({ workspace: a }, context);
			await told;
			await store.removeWorkspace({ workspace: b }, context);
			assert.ok(!w.rows("workspaces").some((row) => row.workspace === a || row.workspace === b));
		} finally {
			close.resolve();
		}
		// The aborted run ends once its hook does.
		await eventually(
			() => store.madePending.value.length,
			(n) => n === 0,
		);
	});

	// A bug from ERNDL-1246, found with ERNDL-1408: the sweep's abort was left unhandled and rejected the process.
	it("the store ending while an aborted `made` still runs reports both aborts (the cut's and the sweep's), none unhandled", async (t) => {
		const close = Promise.withResolvers<void>();
		const { a, told } = await closingWorld(close.promise);
		const reports: string[] = [];
		t.mock.method(console, "error", (line: string) => {
			if (line.includes(`aborting the made of ${a}`)) reports.push(line);
		});
		await store.removeWorkspace({ workspace: a }, context);
		await told;
		// The sweep cleared A's line and aborted its `made` again; both aborts wait for the hook to end.
		await eventually(
			() => w.runs("things.remove"),
			(n) => n === 0,
		);
		// The store ends before the hook does.
		const closing = w.close(context);
		close.resolve();
		await closing;
		await eventually(
			() => reports.length,
			(n) => n === 2,
		);
		assert.ok(reports.every((line) => line.includes("things.store: ended")));
		await open(await world(context));
	});
});
