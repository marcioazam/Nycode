import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import { wrapForBackground } from "../../../src/core/tools/shell/bash-timeout.ts";
import {
	outcomeMessage,
	parseBackgroundNotice,
	waitForBackground,
} from "../../../src/extensions/headless-lean/bg-wait.ts";
import ext from "../../../src/extensions/headless-lean/index.ts";

const NOTICE = (pid: number, log: string) =>
	`out\n[bash-timeout] Still running after 120 s: left running in the background (pid ${pid}, log ${log}). Do not start another copy. To wait for it, use: x`;

test("parseBackgroundNotice: literal notice gives pid and log; the last one wins; no notice gives undefined", () => {
	assert.deepEqual(parseBackgroundNotice(NOTICE(4242, "/tmp/nycode-bg/a.log")), {
		pid: 4242,
		log: "/tmp/nycode-bg/a.log",
	});
	assert.deepEqual(parseBackgroundNotice(`${NOTICE(1, "/a.log")}\n${NOTICE(2, "/b.log")}`), { pid: 2, log: "/b.log" });
	assert.equal(parseBackgroundNotice("Command timed out after 120 seconds"), undefined);
	assert.equal(
		parseBackgroundNotice("[bash-timeout] Still running after 120 s: left running in the background"),
		undefined,
	);
});

test("wrapForBackground still prints the wording parseBackgroundNotice relies on", () => {
	const script = wrapForBackground("x", 120, "id");
	assert.ok(script.includes("[bash-timeout] Still running after"));
	assert.ok(script.includes("left running in the background (pid $__nycodebg_p, log $__nycodebg_l)"));
});

function fakeClock(alive: (now: number) => boolean) {
	let t = 1_000;
	const sleeps: number[] = [];
	return {
		sleeps,
		deps: {
			isAlive: () => alive(t),
			sleep: async (ms: number) => {
				sleeps.push(ms);
				t += ms;
			},
			now: () => t,
			capMs: 10_000,
			pollMs: 1_000,
		},
	};
}

test("waitForBackground: resolves as soon as the entry dies", async () => {
	const c = fakeClock((t) => t < 3_000);
	const out = await waitForBackground([{ pid: 7, log: "/l", movedAt: 1_000, reported: false }], c.deps);
	assert.deepEqual(out, [{ pid: 7, log: "/l", finished: true }]);
	assert.equal(c.sleeps.length, 2);
});

test("waitForBackground: stops at movedAt + capMs with finished false", async () => {
	const c = fakeClock(() => true);
	const out = await waitForBackground([{ pid: 7, log: "/l", movedAt: 1_000, reported: false }], c.deps);
	assert.deepEqual(out, [{ pid: 7, log: "/l", finished: false }]);
	assert.equal(c.deps.now(), 11_000);
});

test("waitForBackground: never sleeps when nothing is alive", async () => {
	const c = fakeClock(() => false);
	const out = await waitForBackground([{ pid: 7, log: "/l", movedAt: 1_000, reported: false }], c.deps);
	assert.deepEqual(out, [{ pid: 7, log: "/l", finished: true }]);
	assert.deepEqual(c.sleeps, []);
});

const head =
	"[bash-background] You ended your turn while a command you left running in the background was still running.";

test("outcomeMessage: exact text for a finished and a still-running entry", () => {
	const text = outcomeMessage(
		[
			{ pid: 1, log: "/a.log", finished: true },
			{ pid: 2, log: "/b.log", finished: false },
		],
		(log) => `tail of ${log}`,
	);
	assert.equal(
		text,
		`${head}\npid 1, log /a.log: finished\nLast output:\ntail of /a.log\n\n${head}\npid 2, log /b.log: still running after waiting 600 s since it moved to the background\nLast output:\ntail of /b.log`,
	);
});

test("outcomeMessage: tail is the last 4000 characters; an unreadable log says so", () => {
	const dir = mkdtempSync(join(tmpdir(), "bgw-"));
	const log = join(dir, "x.log");
	writeFileSync(log, `HEAD${"a".repeat(3_995)}TAIL`);
	const cut = outcomeMessage([{ pid: 1, log, finished: true }]);
	const tail = cut.split("Last output:\n")[1];
	assert.equal(tail?.length, 4_000);
	assert.ok(tail?.endsWith("TAIL"));
	assert.ok(!cut.includes("HEAD"));
	assert.ok(
		outcomeMessage([{ pid: 1, log: join(dir, "none.log"), finished: true }]).endsWith(
			"Last output:\n(log not readable)",
		),
	);
});

type Handler = (event: unknown, ctx: unknown) => unknown;
const KEYS = [
	"NYCODE_HEADLESS_LEAN",
	"NYCODE_HEADLESS_BG_WAIT",
	"NYCODE_SUBAGENT_DEPTH",
	"NYCODE_SUBAGENT",
	"NYCODE_FORK_SNAPSHOT",
	"NYCODE_CODING_AGENT_DIR",
];
function load(env: Record<string, string>) {
	const saved = { ...process.env };
	for (const k of KEYS) delete process.env[k];
	process.env.NYCODE_CODING_AGENT_DIR = mkdtempSync(join(tmpdir(), "bgw-agent-"));
	Object.assign(process.env, env);
	const handlers: Record<string, Handler> = {};
	ext({
		on: (name: string, h: Handler) => {
			handlers[name] = h;
		},
		getActiveTools: () => [],
		setActiveTools: () => {},
	} as never);
	const restore = () => {
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	};
	const h = (name: string): Handler => {
		const fn = handlers[name];
		if (!fn) throw new Error(`missing ${name}`);
		return fn;
	};
	return { h, restore };
}

const bashResult = (pid: number, log: string) => ({
	toolName: "bash",
	content: [{ type: "text", text: NOTICE(pid, log) }],
});
const settle = (outcome = "completed") => ({
	type: "agent_before_settle",
	entries: [{ type: "custom", customType: "x" }],
	outcome,
});
const HEADLESS = { hasUI: false };

type Settled = {
	entries: Array<{ type: string; customType?: string; content?: string; display?: boolean }>;
	continue: boolean;
};

function shortChild(): { pid: number; log: string } {
	const child = spawn("sleep", ["1"], { stdio: "ignore" });
	child.unref();
	const log = join(mkdtempSync(join(tmpdir(), "bgw-log-")), "c.log");
	writeFileSync(log, "line1\nlast line\n");
	return { pid: child.pid ?? 0, log };
}

test("toggle off (default): the notice is ignored and settle returns undefined at once", async () => {
	const { h, restore } = load({});
	try {
		const { pid, log } = shortChild();
		h("tool_result")(bashResult(pid, log), HEADLESS);
		assert.equal(await h("agent_before_settle")(settle(), HEADLESS), undefined);
	} finally {
		restore();
	}
});

test("toggle on, top level: settle waits for the child, continues once with the outcome, then reports nothing", async () => {
	const { h, restore } = load({ NYCODE_HEADLESS_BG_WAIT: "1" });
	try {
		const { pid, log } = shortChild();
		assert.equal(h("tool_result")(bashResult(pid, log), HEADLESS), undefined);
		const started = Date.now();
		const out = (await h("agent_before_settle")(settle(), HEADLESS)) as Settled;
		assert.ok(Date.now() - started >= 500);
		assert.equal(out.continue, true);
		assert.equal(out.entries.length, 2);
		const msg = out.entries[1];
		assert.equal(msg?.type, "custom_message");
		assert.equal(msg?.customType, "bg-wait");
		assert.equal(msg?.display, true);
		assert.ok(msg?.content?.includes(`pid ${pid}, log ${log}: finished`));
		assert.ok(msg?.content?.endsWith("Last output:\nline1\nlast line\n"));
		assert.equal(await h("agent_before_settle")(settle(), HEADLESS), undefined);
	} finally {
		restore();
	}
});

test("toggle on: a subagent depth, a UI, a subagent env or a fork snapshot track nothing", async () => {
	for (const [env, ctx] of [
		[{ NYCODE_SUBAGENT_DEPTH: "1" }, HEADLESS],
		[{}, { hasUI: true }],
		[{ NYCODE_SUBAGENT: "1" }, HEADLESS],
		[{ NYCODE_FORK_SNAPSHOT: "1" }, HEADLESS],
	] as const) {
		const { h, restore } = load({ NYCODE_HEADLESS_BG_WAIT: "1", ...env });
		try {
			h("tool_result")(bashResult(process.pid, "/nope.log"), ctx);
			assert.equal(await h("agent_before_settle")(settle(), ctx), undefined);
		} finally {
			restore();
		}
	}
});

test("toggle on: an aborted or errored outcome does not wait and keeps the entry for a later completion", async () => {
	const { h, restore } = load({ NYCODE_HEADLESS_BG_WAIT: "1" });
	try {
		const { pid, log } = shortChild();
		h("tool_result")(bashResult(pid, log), HEADLESS);
		assert.equal(await h("agent_before_settle")(settle("aborted"), HEADLESS), undefined);
		assert.equal(await h("agent_before_settle")(settle("error"), HEADLESS), undefined);
		const out = (await h("agent_before_settle")(settle("completed"), HEADLESS)) as Settled;
		assert.equal(out.continue, true);
	} finally {
		restore();
	}
});

test("toggle on: at most 3 continuations per process", async () => {
	const { h, restore } = load({ NYCODE_HEADLESS_BG_WAIT: "1" });
	try {
		const dead = spawn("true", [], { stdio: "ignore" });
		await new Promise((r) => dead.once("exit", r));
		for (let i = 0; i < 4; i++) {
			h("tool_result")(bashResult(dead.pid ?? 0, "/nope.log"), HEADLESS);
			const out = await h("agent_before_settle")(settle(), HEADLESS);
			assert.equal(out === undefined, i === 3);
		}
	} finally {
		restore();
	}
});
