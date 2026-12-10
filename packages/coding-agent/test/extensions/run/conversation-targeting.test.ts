// The finish notice of a run goes to the conversation that started it, and live to a fork of it made after the start:
// a run that ends while its conversation is not live is held and delivered there, without a turn, when it starts
// again. With several conversations live in one process (ACP sessions) each one gets it.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../../src/core/extensions/types.ts";
import runExtension from "../../../src/extensions/run/index.ts";
import { type RunRecord, RunRegistry, sharedRegistry } from "../../../src/extensions/run/registry.ts";

type Handler = (event: unknown, ctx: unknown) => unknown;
interface Sent {
	content: string;
	display: boolean;
	triggerTurn: boolean | undefined;
}

const tmp = mkdtempSync(join(tmpdir(), "run-conversation-targeting-"));
const savedRuns = process.env.NYCODE_RUNS_DIR;
const reg = sharedRegistry();
const realNow = reg.now;
beforeAll(() => {
	process.env.NYCODE_RUNS_DIR = join(tmp, "runs");
	// Every read a later instant: a fork and a run start never share a millisecond.
	let clock = 1_700_000_000_000;
	reg.now = () => clock++;
});
afterAll(() => {
	reg.now = realNow;
	if (savedRuns === undefined) delete process.env.NYCODE_RUNS_DIR;
	else process.env.NYCODE_RUNS_DIR = savedRuns;
	rmSync(tmp, { recursive: true, force: true });
});

/** The registry is process-wide and keeps held records and its shared flag across sessions: reset both per case. */
const internals = (): { held: RunRecord[]; shared: boolean } =>
	reg as unknown as { held: RunRecord[]; shared: boolean };
const heldList = (): RunRecord[] => internals().held;

let handlers: Map<string, Handler>;
let sent: Sent[];
let current: string;

type Reason = "startup" | "new" | "resume" | "fork" | "reload";
const ctxOf = (): ExtensionContext =>
	({ cwd: tmp, hasUI: false, sessionManager: { getSessionId: () => current } }) as unknown as ExtensionContext;
const shutdown = (reason: Reason): void => void handlers.get("session_shutdown")?.({ reason }, ctxOf());
function start(id: string, reason: Reason): void {
	current = id;
	handlers.get("session_start")?.({ reason }, ctxOf());
}
/** One `session_shutdown` then `session_start` of the single extension instance, as the host does on a switch. */
function switchTo(id: string, reason: Reason): void {
	shutdown(reason);
	start(id, reason);
}

const started = (name: string, extra: Partial<RunRecord> = {}): RunRecord =>
	reg.add({ name, command: name, cwd: "/", awaited: true, ...extra });
const ended = (r: RunRecord): void => reg.finish(r, { exitCode: 0 });

/** One extension instance, as the host binds one per session: its handlers by event, and what it sent. */
function instance(): { handlers: Map<string, Handler>; sent: Sent[] } {
	const own = { handlers: new Map<string, Handler>(), sent: [] as Sent[] };
	const api = {
		on: (name: string, handler: Handler) => void own.handlers.set(name, handler),
		registerTool: () => {},
		sendMessage: (msg: { content: string; display: boolean }, opts: { triggerTurn?: boolean }) =>
			void own.sent.push({ content: msg.content, display: msg.display, triggerTurn: opts.triggerTurn }),
	};
	runExtension(api as unknown as ExtensionAPI); // the fake carries only what the extension calls
	return own;
}

beforeEach(() => {
	({ handlers, sent } = instance());
});

afterEach(() => {
	handlers.get("session_shutdown")?.(
		{ reason: "quit" },
		{ cwd: tmp, hasUI: false, sessionManager: { getSessionId: () => current } },
	);
	reg.resetSession();
	heldList().length = 0;
	internals().shared = false;
});

describe("run finish notice targets its conversation", () => {
	it("(a) started in A, finished while B is active: held, then delivered once and quietly on resume of A", () => {
		switchTo("conv-a1", "startup");
		const r = started("job-a");
		expect(r.origin).toBe("conv-a1");
		switchTo("conv-b1", "new");
		ended(r);
		expect(sent).toEqual([]);
		switchTo("conv-a1", "resume");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(false);
		expect(sent[0]?.display).toBe(true);
		expect(sent[0]?.content).toContain("Run terminou:");
		expect(sent[0]?.content).toContain("job-a");
		switchTo("conv-b1", "resume");
		switchTo("conv-a1", "resume");
		expect(sent).toHaveLength(1);
	});

	it("(b) started in A, finished in a fork of A: delivered there at once with a turn, and to A, quietly, on return", () => {
		switchTo("conv-a2", "startup");
		const r = started("job-b");
		switchTo("conv-f2", "fork");
		ended(r);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(true);
		switchTo("conv-a2", "resume");
		expect(sent).toHaveLength(2);
		expect(sent[1]?.triggerTurn).toBe(false);
		expect(sent[1]?.content).toContain("job-b");
		switchTo("conv-f2", "resume");
		switchTo("conv-a2", "resume");
		expect(sent).toHaveLength(2);
	});

	it("(c) started in a fork F of A: not delivered to A, delivered once and quietly when F returns", () => {
		switchTo("conv-a3", "startup");
		switchTo("conv-f3", "fork");
		const r = started("job-c");
		expect(r.origin).toBe("conv-f3");
		switchTo("conv-a3", "resume");
		ended(r);
		expect(sent).toEqual([]);
		switchTo("conv-f3", "resume");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(false);
		switchTo("conv-a3", "resume");
		switchTo("conv-f3", "resume");
		expect(sent).toHaveLength(1);
	});

	it("(d) a record without origin still reaches the current session as before", () => {
		switchTo("conv-a4", "startup");
		const r = started("job-d");
		delete r.origin; // as a record added before any session_start
		switchTo("conv-b4", "new");
		ended(r);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(true);
		// Delivered live: nothing is kept for later (no conversation could take it back).
		expect(heldList()).toEqual([]);
	});

	it("(e) holds at most 32 records and drops the oldest", () => {
		switchTo("conv-a5", "startup");
		switchTo("conv-b5", "new");
		for (let i = 0; i < 40; i++) ended(started(`job-${String(i).padStart(2, "0")}`, { origin: "conv-a5" }));
		expect(heldList()).toHaveLength(32);
		switchTo("conv-a5", "resume");
		expect(sent).toHaveLength(32);
		expect(sent.every((s) => s.triggerTurn === false)).toBe(true);
		expect(sent[0]?.content).toContain("job-08");
		expect(sent.some((s) => s.content.includes("job-07"))).toBe(false);
		expect(sent.at(-1)?.content).toContain("job-39");
		expect(heldList()).toHaveLength(0);
	});

	it("(f) a held notice leaves the wake budget untouched: eight finishes still start a turn, the ninth does not", () => {
		switchTo("conv-a6", "startup");
		const held = started("job-held");
		switchTo("conv-b6", "new");
		ended(held);
		switchTo("conv-a6", "resume");
		for (let i = 0; i < 9; i++) ended(started(`job-wake-${i}`));
		expect(sent.map((s) => s.triggerTurn)).toEqual([false, true, true, true, true, true, true, true, true, false]);
	});

	it("(g) a fork of a fork gets it live; the middle fork, inactive at the finish, does not; A gets it held", () => {
		switchTo("conv-a7", "startup");
		const r = started("job-g");
		switchTo("conv-f7", "fork");
		switchTo("conv-g7", "fork");
		ended(r);
		expect(sent.map((s) => s.triggerTurn)).toEqual([true]);
		switchTo("conv-f7", "resume");
		expect(sent).toHaveLength(1);
		switchTo("conv-a7", "resume");
		expect(sent.map((s) => s.triggerTurn)).toEqual([true, false]);
	});

	it("(h) a fork made before the run started does not get it: it is held for A", () => {
		switchTo("conv-a8", "startup");
		switchTo("conv-f8", "fork");
		switchTo("conv-a8", "resume");
		const r = started("job-h");
		switchTo("conv-f8", "resume");
		ended(r);
		expect(sent).toEqual([]);
		switchTo("conv-a8", "resume");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(false);
		expect(sent[0]?.content).toContain("job-h");
	});

	it("(i) a finish between session_shutdown and the next session_start is held for its own conversation", () => {
		switchTo("conv-a9", "startup");
		const r = started("job-i");
		shutdown("new");
		ended(r);
		start("conv-b9", "new");
		expect(sent).toEqual([]);
		switchTo("conv-a9", "resume");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(false);
		expect(sent[0]?.content).toContain("job-i");
	});

	it("(j) a finish during a reload reaches the same conversation once, quietly", () => {
		switchTo("conv-a10", "startup");
		const r = started("job-j");
		shutdown("reload");
		ended(r);
		start("conv-a10", "reload");
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(false);
		expect(heldList()).toEqual([]);
	});

	it("(k) a finish that sends no message (not awaited, or stopped) is not held", () => {
		switchTo("conv-a11", "startup");
		const quiet = started("job-k-quiet", { awaited: false });
		const stopped = started("job-k-stopped", { stopRequested: true });
		switchTo("conv-b11", "new");
		ended(quiet);
		ended(stopped);
		expect(heldList()).toEqual([]);
		switchTo("conv-a11", "resume");
		expect(sent).toEqual([]);
	});

	it("(l) two conversations live at once (ACP sessions): each gets every notice with its turn, none is held", () => {
		switchTo("conv-s1", "startup");
		const early = started("job-l-early");
		// ACP binds one instance per session/new in the same process, with no session_shutdown in between.
		const second = instance();
		const ctxS2 = { cwd: tmp, hasUI: false, sessionManager: { getSessionId: () => "conv-s2" } };
		second.handlers.get("session_start")?.({ reason: "startup" }, ctxS2);
		let secondLive = true;
		onTestFinished(() => {
			if (secondLive) second.handlers.get("session_shutdown")?.({ reason: "quit" }, ctxS2);
		});
		const late = started("job-l-late");
		// The registry names the session that started last, whichever one called: no conversation may lose the notice.
		expect([early.origin, late.origin]).toEqual(["conv-s1", "conv-s2"]);
		ended(early);
		ended(late);
		for (const s of [sent, second.sent]) {
			expect(s.map((m) => m.triggerTurn)).toEqual([true, true]);
			expect(s.map((m) => /job-l-\w+/.exec(m.content)?.[0])).toEqual(["job-l-early", "job-l-late"]);
		}
		// One of them ends (an SDK host): a run named after it, but possibly the other's, still reaches the one left.
		second.handlers.get("session_shutdown")?.({ reason: "quit" }, ctxS2);
		secondLive = false;
		const after = started("job-l-after");
		expect(after.origin).toBe("conv-s2");
		ended(after);
		expect(sent.map((m) => /job-l-\w+/.exec(m.content)?.[0])).toEqual(["job-l-early", "job-l-late", "job-l-after"]);
		expect(sent.at(-1)?.triggerTurn).toBe(true);
		expect(second.sent).toHaveLength(2);
		expect(heldList()).toEqual([]);
	});
});

describe("RunRegistry conversation links", () => {
	const none = (): void => {};

	it("a fork of a fork reaches the runs of the first conversation started before the first fork, and only those", () => {
		const fresh = new RunRegistry();
		let t = 0;
		fresh.now = () => ++t;
		fresh.enterSession("conv-a", false, none);
		const before = fresh.add({ name: "x", command: "x", cwd: "/" });
		fresh.enterSession("conv-f", true, none);
		fresh.enterSession("conv-a", false, none);
		const after = fresh.add({ name: "y", command: "y", cwd: "/" });
		fresh.enterSession("conv-f", false, none);
		fresh.enterSession("conv-g", true, none);
		expect(fresh.reaches(before, "conv-g")).toBe(true);
		expect(fresh.reaches(after, "conv-g")).toBe(false);
		expect(fresh.reaches(after, "conv-a")).toBe(true);
	});

	it("entering a live id again (ACP session/load) replaces its delivery and keeps targeting on", () => {
		const fresh = new RunRegistry();
		const got: string[] = [];
		fresh.enterSession("conv-x", false, () => got.push("old"));
		fresh.enterSession("conv-x", false, () => got.push("new"));
		fresh.finish(fresh.add({ name: "x", command: "x", cwd: "/", awaited: true }), { exitCode: 0 });
		expect(got).toEqual(["new"]);
		// Still one live conversation, not two: another conversation's run is held for it, not delivered here.
		const other = fresh.add({ name: "y", command: "y", cwd: "/", awaited: true, origin: "conv-other" });
		fresh.finish(other, { exitCode: 0 });
		expect(got).toEqual(["new"]);
		expect(fresh.takeHeld("conv-other")).toEqual([other]);
	});

	it("a run registered in the same clock tick as a later fork still reaches it", () => {
		const fresh = new RunRegistry();
		// A millisecond clock can give both the same time; the run was registered first, so it is before the fork.
		fresh.now = () => 7;
		fresh.enterSession("conv-a", false, none);
		const run = fresh.add({ name: "x", command: "x", cwd: "/" });
		fresh.enterSession("conv-f", true, none);
		expect(fresh.reaches(run, "conv-f")).toBe(true);
	});

	it("the fork flag on the current conversation's own id keeps its link instead of linking it to itself", () => {
		const fresh = new RunRegistry();
		let t = 0;
		fresh.now = () => ++t;
		fresh.enterSession("conv-a", false, none);
		const before = fresh.add({ name: "x", command: "x", cwd: "/" });
		fresh.enterSession("conv-f", true, none);
		fresh.enterSession("conv-f", true, none);
		expect(fresh.reaches(before, "conv-f")).toBe(true);
	});

	it("a cycle in the fork links (a reused id) ends the walk instead of looping", () => {
		const fresh = new RunRegistry();
		fresh.enterSession("conv-p", false, none);
		fresh.enterSession("conv-q", true, none);
		fresh.enterSession("conv-p", true, none); // conv-p -> conv-q -> conv-p
		const other = fresh.add({ name: "x", command: "x", cwd: "/", origin: "conv-other" });
		expect(fresh.reaches(other, "conv-p")).toBe(false);
		const mine = fresh.add({ name: "y", command: "y", cwd: "/" });
		expect(mine.origin).toBe("conv-p");
		expect(fresh.reaches(mine, "conv-p")).toBe(true);
	});
});
