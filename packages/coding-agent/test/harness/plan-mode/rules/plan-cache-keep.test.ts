// Port of the plan-cache-keep patch test (nycode 1.7.0) to vitest against the embedded source.
// Bug (2026-11-14): ao sair do modo plano um handler `context` removia as notas [PLAN MODE ACTIVE] do
// histórico; o nycode então reenviava prompt e ferramentas como cabeçalho novo e o cache de prompt era perdido
// (0 de 35,7k tokens lidos). Agora nada é removido e a saída acrescenta uma nota [PLAN MODE ENDED].
import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { fakeNycode, type Loose } from "../support.ts";

vi.hoisted(() => {
	process.env.NO_COLOR = "1";
});

function load() {
	const fake = fakeNycode({ active: ["read", "bash", "edit", "write"], flag: false });
	const theme = { fg: (_c: string, t: string) => t, bold: (t: string) => t };
	const ctx: Loose = {
		hasUI: true,
		isIdle: () => true,
		sessionManager: { getSessionId: () => "abcdef0123456789" },
		ui: { theme, notify() {}, setStatus() {}, setWidget() {} },
	};
	return {
		handlers: fake.handlers,
		sent: fake.sent as Array<{ customType: string; content: string }>,
		toggle: () => fake.shortcuts[0].handler(ctx) as Promise<void>,
		tools: () => fake.active(),
	};
}

test("nenhum handler context: o histórico não é reescrito ao sair do modo plano", () => {
	assert.equal(load().handlers.context, undefined);
});

test("sair do modo plano acrescenta a nota [PLAN MODE ENDED] e devolve as ferramentas", async () => {
	const s = load();
	await s.toggle();
	assert.deepEqual(s.tools(), ["read", "bash", "write", "edit"]);
	assert.equal(s.sent.length, 0);
	await s.toggle();
	assert.deepEqual(s.tools(), ["read", "bash", "edit", "write"]);
	assert.deepEqual(
		s.sent.map((m) => m.customType),
		["plan-mode-ended"],
	);
	assert.match(s.sent[0]!.content, /^\[PLAN MODE ENDED\].*no longer apply/);
});

// Context-economy audit A6.2: on a provider without in-place tool changes, swapping the tool set on entry and on
// exit rewrote the whole cached prompt (24 of the 99 active Anthropic misses measured sat on a plan-mode switch).
test("plan.keepTools: the declared tools do not change and the guard still blocks writes", async () => {
	const fake = fakeNycode({ active: ["read", "bash", "edit", "write"], flag: false, keepTools: true });
	const theme = { fg: (_c: string, t: string) => t, bold: (t: string) => t };
	const ctx: Loose = {
		hasUI: true,
		isIdle: () => true,
		cwd: "/tmp",
		sessionManager: { getSessionId: () => "abcdef0123456789" },
		ui: { theme, notify() {}, setStatus() {}, setWidget() {} },
	};
	const declared: string[][] = [];
	const setActiveTools = fake.nycode.setActiveTools;
	fake.nycode.setActiveTools = (names: string[]) => {
		declared.push(names);
		setActiveTools(names);
	};

	await fake.shortcuts[0].handler(ctx);
	assert.deepEqual(fake.active(), ["read", "bash", "edit", "write"]);
	const blocked = await fake.on.tool_call({ toolName: "edit", input: { path: "/tmp/src/a.ts" } }, ctx);
	assert.equal(blocked?.block, true);
	assert.equal(
		(await fake.on.tool_call({ toolName: "read", input: { path: "/tmp/src/a.ts" } }, ctx))?.block,
		undefined,
	);

	await fake.shortcuts[0].handler(ctx);
	assert.deepEqual(fake.active(), ["read", "bash", "edit", "write"]);
	assert.deepEqual(declared, []);
	assert.equal(
		(await fake.on.tool_call({ toolName: "edit", input: { path: "/tmp/src/a.ts" } }, ctx))?.block,
		undefined,
	);
});

function keepToolsSession(active: string[], keepTools: boolean) {
	const opts = { active, flag: false, keepTools };
	const fake = fakeNycode(opts);
	const theme = { fg: (_c: string, t: string) => t, bold: (t: string) => t };
	const ctx: Loose = {
		hasUI: true,
		isIdle: () => true,
		cwd: "/tmp",
		sessionManager: { getSessionId: () => "abcdef0123456789" },
		ui: { theme, notify() {}, setStatus() {}, setWidget() {} },
	};
	const call = async (toolName: string, input: Loose) => (await fake.on.tool_call({ toolName, input }, ctx))?.block;
	return { opts, fake, call, toggle: () => fake.shortcuts[0].handler(ctx) as Promise<void> };
}

test("plan.keepTools: every tool outside the plan allowlist is blocked when called", async () => {
	const s = keepToolsSession(["read", "bash", "edit", "write", "mcp__db__drop_table", "deploy"], true);
	await s.toggle();
	assert.equal(await s.call("write", { path: "/tmp/src/a.ts", content: "x" }), true);
	assert.equal(await s.call("bash", { command: "rm -r build" }), true);
	assert.equal(await s.call("bash", { command: "git push origin main" }), true);
	assert.equal(await s.call("mcp__db__drop_table", { table: "users" }), true);
	assert.equal(await s.call("deploy", {}), true);
	assert.equal(await s.call("bash", { command: "ls -la" }), undefined);
});

test("plan.keepTools switched on during plan mode: leaving still gives back the tools that were removed", async () => {
	const s = keepToolsSession(["read", "bash", "edit", "write", "deploy"], false);
	await s.toggle();
	assert.equal(s.fake.active().includes("deploy"), false);
	s.opts.keepTools = true;
	await s.toggle();
	assert.deepEqual(s.fake.active(), ["read", "bash", "edit", "write", "deploy"]);
});
