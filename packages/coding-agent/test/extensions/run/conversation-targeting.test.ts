// The finish notice of a run goes only to the conversation that started it (and its forks): a run that ends while
// another conversation is active is held and delivered, without a turn, when the user comes back.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
beforeAll(() => {
	process.env.NYCODE_RUNS_DIR = join(tmp, "runs");
});
afterAll(() => {
	if (savedRuns === undefined) delete process.env.NYCODE_RUNS_DIR;
	else process.env.NYCODE_RUNS_DIR = savedRuns;
	rmSync(tmp, { recursive: true, force: true });
});

const reg = sharedRegistry();
/** The registry is process-wide and keeps held records across sessions: empty the list between cases. */
const heldList = (): RunRecord[] => (reg as unknown as { held: RunRecord[] }).held;

let handlers: Map<string, Handler>;
let sent: Sent[];
let current: string;

/** One `session_shutdown` then `session_start` of the single extension instance, as the host does on a switch. */
function switchTo(id: string, reason: "startup" | "new" | "resume" | "fork"): void {
	current = id;
	const ctx = {
		cwd: tmp,
		hasUI: false,
		sessionManager: { getSessionId: () => current },
	} as unknown as ExtensionContext;
	handlers.get("session_shutdown")?.({ reason }, ctx);
	handlers.get("session_start")?.({ reason }, ctx);
}

const started = (name: string, extra: Partial<RunRecord> = {}): RunRecord =>
	reg.add({ name, command: name, cwd: "/", awaited: true, ...extra });
const ended = (r: RunRecord): void => reg.finish(r, { exitCode: 0 });

beforeEach(() => {
	handlers = new Map();
	sent = [];
	const api = {
		on: (name: string, handler: Handler) => void handlers.set(name, handler),
		registerTool: () => {},
		sendMessage: (msg: { content: string; display: boolean }, opts: { triggerTurn?: boolean }) =>
			void sent.push({ content: msg.content, display: msg.display, triggerTurn: opts.triggerTurn }),
	};
	runExtension(api as unknown as ExtensionAPI); // the fake carries only what the extension calls
});

afterEach(() => {
	handlers.get("session_shutdown")?.(
		{ reason: "quit" },
		{ cwd: tmp, hasUI: false, sessionManager: { getSessionId: () => current } },
	);
	reg.resetSession();
	heldList().length = 0;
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

	it("(b) started in A, finished in a fork of A: delivered at once and starts a turn", () => {
		switchTo("conv-a2", "startup");
		const r = started("job-b");
		switchTo("conv-f2", "fork");
		ended(r);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.triggerTurn).toBe(true);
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
});

describe("RunRegistry conversation links", () => {
	it("before any session_start every run belongs to the active conversation, even one with an origin", () => {
		const fresh = new RunRegistry();
		const r = fresh.add({ name: "x", command: "x", cwd: "/", origin: "conv-x" });
		expect(fresh.belongsToCurrent(r)).toBe(true);
	});

	it("a cycle in the fork links (a reused id) ends the walk instead of looping", () => {
		const fresh = new RunRegistry();
		fresh.enterSession("conv-p", false);
		fresh.enterSession("conv-q", true);
		fresh.enterSession("conv-p", true); // conv-p -> conv-q -> conv-p
		const other = fresh.add({ name: "x", command: "x", cwd: "/", origin: "conv-other" });
		expect(fresh.belongsToCurrent(other)).toBe(false);
		const mine = fresh.add({ name: "y", command: "y", cwd: "/" });
		expect(mine.origin).toBe("conv-p");
		expect(fresh.belongsToCurrent(mine)).toBe(true);
	});
});
