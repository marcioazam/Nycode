// bash-main-guard: the main interactive session never blocks (ported from the wave 9 bash-timeout test; the 600/1800 policy is the core's K8).
import assert from "node:assert/strict";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, test } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { type SandboxRuntime, setActiveSandboxRuntime } from "../../../src/core/sandbox/runtime.ts";
import { backgroundShell, type StartBackground } from "../../../src/extensions/_shared/seams/background-shell.ts";
import { waitsInForeground } from "../../../src/extensions/bash-main-guard/foreground-wait.ts";
import ext, { decide, MAIN_WAIT_S } from "../../../src/extensions/bash-main-guard/index.ts";
import {
	createHarness,
	createTestUiContext,
	getMessageText,
	getToolResult,
	type Harness,
	type HarnessOptions,
} from "../../suite/harness.ts";

/** The run extension's starter: while it is registered a bash call can run in the background. */
const starter = () => ({ id: "r1", logPath: "/tmp/r1.log" });
/** Background tasks off (Claude Code's switch): the starter is there, but a background bash call would not start. */
const NO_BACKGROUND = { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" };
const harnesses: Harness[] = [];
afterEach(() => {
	backgroundShell.set(undefined);
	setActiveSandboxRuntime(undefined);
	for (const harness of harnesses.splice(0)) harness.cleanup();
});

type Handler = (event: unknown, ctx: unknown) => { block?: boolean; reason?: string } | undefined;

/** The shells as `getAllTools` reports them in a session: the built-in tools. */
const BUILTIN_SHELLS = [
	{ name: "bash", sourceInfo: { source: "builtin" } },
	{ name: "powershell", sourceInfo: { source: "builtin" } },
];

function run(
	toolName: string,
	input: Record<string, unknown>,
	ctx: unknown = undefined,
	env: Record<string, string | undefined> = {},
	settings: unknown = {},
	{ tools = BUILTIN_SHELLS, parentToolCallId }: { tools?: unknown[]; parentToolCallId?: string } = {},
) {
	let handler: Handler | undefined;
	ext(
		{
			getSettings: () => settings,
			getAllTools: () => tools,
			on: (name: string, h: Handler) => {
				if (name === "tool_call") handler = h;
			},
		} as unknown as ExtensionAPI,
		env,
	);
	const out = handler?.({ toolName, input, ...(parentToolCallId === undefined ? {} : { parentToolCallId }) }, ctx);
	return { out, input };
}

test("decide: sem timeout vale o padrão; acima do teto devolve o pedido", () => {
	const lim = { def: 120, max: 600 };
	assert.deepEqual(decide(undefined, lim), { kind: "timeout", timeout: 120 });
	assert.deepEqual(decide(-1, lim), { kind: "timeout", timeout: 120 });
	for (const v of [0, Number.NaN, Number.POSITIVE_INFINITY])
		assert.deepEqual(decide(v, lim), { kind: "timeout", timeout: 120 }, String(v));
	assert.deepEqual(decide(300, lim), { kind: "timeout", timeout: 300 });
	assert.deepEqual(decide(600, lim), { kind: "timeout", timeout: 600 });
	assert.deepEqual(decide(601, lim), { kind: "over", requested: 601 });
});

test("só mexe em bash e run", () => {
	const { out, input } = run("read", { path: "x" }, { hasUI: true });
	assert.equal(out, undefined);
	assert.deepEqual(input, { path: "x" });
});

// Sessão principal interativa: nada pode prender o turno enquanto o usuário espera.
// Números: Claude Code usa 120 s de padrão e 600 s de teto no Bash em primeiro plano; Codex devolve o controle em até 30 s.
const UI = { hasUI: true };

test("sessão principal: padrão 120 s e teto 600 s; acima do teto roda em segundo plano", () => {
	backgroundShell.set(starter);
	assert.equal(run("bash", { command: "make" }, UI).input.timeout, 120);
	assert.equal(run("bash", { command: "make", timeout: 600 }, UI).input.timeout, 600);
	const { out, input } = run("bash", { command: "make", timeout: 601 }, UI);
	assert.equal(out, undefined);
	assert.deepEqual(input, { command: "make", timeout: 601, run_in_background: true });
});

test("subagente e modo sem UI mantêm 600 s / 1800 s e podem dormir", () => {
	backgroundShell.set(starter);
	for (const [ctx, env] of [
		[UI, { NYCODE_SUBAGENT_DEPTH: "1" }],
		[{ hasUI: false }, {}],
		[undefined, {}],
	] as const) {
		assert.equal(run("bash", { command: "make" }, ctx, env).input.timeout, undefined);
		const sleeps = run("bash", { command: "sleep 240; ls", timeout: 900 }, ctx, env);
		assert.equal(sleeps.out, undefined);
		assert.deepEqual(sleeps.input, { command: "sleep 240; ls", timeout: 900 });
		assert.equal(run("run", { action: "wait", id: "r1", timeout_s: 900 }, ctx, env).input.timeout_s, 900);
	}
});

test("espera em primeiro plano: sleep de 30 s ou mais, ou laço de consulta com sleep", () => {
	for (const c of [
		'sleep 240; cd x && python3 -c "1"',
		"make && sleep 30",
		"sleep 1m",
		"sleep 0.5h",
		"sleep 20; sleep 15",
		"while ! test -f x; do sleep 2; done",
		"until curl -sf localhost; do\n  sleep 1\ndone",
		"(sleep 45)",
		"timeout 100 sleep 60",
	])
		assert.equal(waitsInForeground(c), true, c);
	for (const c of [
		"sleep 5; ls",
		"sleep 29",
		'rg "sleep 240" src',
		"echo sleep 600",
		"for f in a b; do sleep 1; done",
		"git log --grep=sleep",
		"ls",
	])
		assert.equal(waitsInForeground(c), false, c);
});

// ADR-0044: a refusal cost a turn (1.6 to 1.7 refusals per affected session in the census) and the model retried the
// same wait; running it in the background is what the refusal asked for.
test("sessão principal com a extensão run: o que prenderia o turno roda em segundo plano, com o resto do input intacto", () => {
	backgroundShell.set(starter);
	const cases: Array<[string, Record<string, unknown>]> = [
		["bash", { command: "sleep 240; python3 x.py" }],
		["bash", { command: "while ! test -f x; do sleep 2; done" }],
		["bash", { command: "make", timeout: 900 }],
		["bash", { command: "sleep 240; ls", timeout: 300 }],
		["powershell", { command: "Get-Process", timeout: 900 }],
	];
	for (const [tool, input] of cases) {
		const before = { ...input };
		const r = run(tool, input, UI);
		assert.equal(r.out, undefined, String(input.command));
		assert.deepEqual(r.input, { ...before, run_in_background: true });
	}
	const quick = run("bash", { command: "sleep 5; ls" }, UI);
	assert.equal(quick.out, undefined);
	assert.deepEqual(quick.input, { command: "sleep 5; ls", timeout: 120 });
});

test("sessão principal: run_in_background explícito passa intacto onde o segundo plano começa", () => {
	backgroundShell.set(starter);
	const input = { command: "sleep 240; ls", timeout: 900, run_in_background: true };
	const r = run("bash", input, UI);
	assert.equal(r.out, undefined);
	assert.deepEqual(r.input, { command: "sleep 240; ls", timeout: 900, run_in_background: true });
	// Nothing waits in the foreground, so nothing is rewritten: no timeout is added (a background run has none).
	const quick = run("bash", { command: "make", run_in_background: true }, UI);
	assert.equal(quick.out, undefined);
	assert.deepEqual(quick.input, { command: "make", run_in_background: true });
});

// Where it cannot start the bash tool throws "not available" and the foreground retry is refused: one refusal instead.
test("sessão principal: run_in_background explícito sem segundo plano segue a regra de primeiro plano", () => {
	const waits = { command: "sleep 240; ls", run_in_background: true };
	const without = run("bash", { ...waits }, UI);
	assert.equal(without.out?.block, true);
	assert.match(without.out?.reason ?? "", /^bash: este comando espera em primeiro plano .* nohup <cmd> > log 2>&1 &/);
	backgroundShell.set(starter);
	const off = run("bash", { ...waits }, UI, NO_BACKGROUND);
	assert.equal(off.out?.block, true);
	assert.match(
		off.out?.reason ?? "",
		/^bash: este comando espera em primeiro plano .* run start \{command, await: true\}/,
	);
	const over = run("bash", { command: "make", timeout: 900, run_in_background: true }, UI, NO_BACKGROUND);
	assert.match(
		over.out?.reason ?? "",
		/^bash: timeout de 900s acima do teto de 600s\. Rode em segundo plano: run start/,
	);
	// Nothing waits: the timeout is set as for any call, and the bash tool reports that it cannot start in the background.
	const quick = run("bash", { command: "ls", run_in_background: true }, UI, NO_BACKGROUND);
	assert.equal(quick.out, undefined);
	assert.deepEqual(quick.input, { command: "ls", run_in_background: true, timeout: 120 });
});

test("sessão principal sem segundo plano (CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1): recusa e aponta para run start", () => {
	backgroundShell.set(starter);
	const waits = run("bash", { command: "sleep 240; python3 x.py" }, UI, NO_BACKGROUND);
	assert.equal(waits.out?.block, true);
	assert.match(
		waits.out?.reason ?? "",
		/^bash: este comando espera em primeiro plano .* run start \{command, await: true\}/,
	);
	assert.deepEqual(waits.input, { command: "sleep 240; python3 x.py" });
	const over = run("bash", { command: "make", timeout: 601 }, UI, NO_BACKGROUND);
	assert.equal(over.out?.block, true);
	assert.match(
		over.out?.reason ?? "",
		/^bash: timeout de 601s acima do teto de 600s\. Rode em segundo plano: run start/,
	);
	assert.deepEqual(over.input, { command: "make", timeout: 601 });
});

test("sessão principal sem a extensão run: recusa e aponta para nohup &, que o guarda deixa passar", () => {
	const waits = run("bash", { command: "sleep 240; python3 x.py" }, UI);
	assert.equal(waits.out?.block, true);
	assert.match(waits.out?.reason ?? "", /^bash: este comando espera em primeiro plano .* nohup <cmd> > log 2>&1 &/);
	assert.doesNotMatch(waits.out?.reason ?? "", /run start/);
	const over = run("bash", { command: "make", timeout: 601 }, UI);
	assert.match(over.out?.reason ?? "", /^bash: timeout de 601s acima do teto de 600s\. Rode em segundo plano: nohup/);
	assert.equal(run("bash", { command: "nohup python3 x.py > log 2>&1 &" }, UI).out, undefined);
	// Both rules hit: the wait is named, since a timeout under the cap would still be refused for the wait.
	const both = run("bash", { command: "sleep 240; ls", timeout: 900 }, UI);
	assert.match(both.out?.reason ?? "", /^bash: este comando espera em primeiro plano .* nohup/);
});

// sandbox.mode wraps only the foreground shell (os-sandbox.ts): a promoted call would leave the OS sandbox unseen.
test("sessão principal com o sandbox de SO: não promove, recusa como antes", () => {
	backgroundShell.set(starter);
	const sandboxed = { sandbox: { mode: "workspace-write" } };
	const waits = run("bash", { command: "sleep 240; python3 x.py" }, UI, {}, sandboxed);
	assert.equal(waits.out?.block, true);
	assert.match(waits.out?.reason ?? "", /^bash: este comando espera em primeiro plano/);
	assert.deepEqual(waits.input, { command: "sleep 240; python3 x.py" });
	const explicit = run("bash", { command: "sleep 240; ls", run_in_background: true }, UI, {}, sandboxed);
	assert.equal(explicit.out?.block, true);
	const over = run("bash", { command: "make", timeout: 900 }, UI, { NYCODE_SANDBOX_MODE: "workspace-write" });
	assert.match(over.out?.reason ?? "", /^bash: timeout de 900s acima do teto de 600s/);
	assert.deepEqual(over.input, { command: "make", timeout: 900 });
});

// An extension may replace bash with a tool that cannot start a background run (examples/extensions/tools/ssh.ts
// throws "not available"): a promotion would trade the refusal for that error, and the model would retry the wait.
test("sessão principal com o bash trocado por uma extensão: não promove, recusa como antes", () => {
	backgroundShell.set(starter);
	const replaced = { tools: [{ name: "bash", sourceInfo: { source: "local" } }, BUILTIN_SHELLS[1]] };
	const waits = run("bash", { command: "sleep 240; python3 x.py" }, UI, {}, {}, replaced);
	assert.equal(waits.out?.block, true);
	assert.match(waits.out?.reason ?? "", /^bash: este comando espera em primeiro plano .* run start/);
	assert.deepEqual(waits.input, { command: "sleep 240; python3 x.py" });
	const over = run("bash", { command: "make", timeout: 900 }, UI, {}, {}, replaced);
	assert.match(over.out?.reason ?? "", /^bash: timeout de 900s acima do teto de 600s/);
	const explicit = run("bash", { command: "sleep 240; ls", run_in_background: true }, UI, {}, {}, replaced);
	assert.equal(explicit.out?.block, true);
	// The built-in powershell beside it still moves to the background.
	const ps = run("powershell", { command: "Get-Process", timeout: 900 }, UI, {}, {}, replaced);
	assert.equal(ps.out, undefined);
	assert.deepEqual(ps.input, { command: "Get-Process", timeout: 900, run_in_background: true });
});

// A call another tool made (a codemode script, `parentToolCallId`) returns to that script: a background start would
// read as a finished command with exit code 0.
test("chamada aninhada (parentToolCallId): não promove, recusa como antes", () => {
	backgroundShell.set(starter);
	const nested = { parentToolCallId: "call_1" };
	const waits = run("bash", { command: "sleep 240; ls" }, UI, {}, {}, nested);
	assert.equal(waits.out?.block, true);
	assert.match(waits.out?.reason ?? "", /^bash: este comando espera em primeiro plano/);
	assert.deepEqual(waits.input, { command: "sleep 240; ls" });
	const over = run("bash", { command: "make", timeout: 900 }, UI, {}, {}, nested);
	assert.match(over.out?.reason ?? "", /^bash: timeout de 900s acima do teto de 600s/);
	assert.deepEqual(over.input, { command: "make", timeout: 900 });
	assert.equal(run("bash", { command: "make" }, UI, {}, {}, nested).input.timeout, 120);
});

// The runtime sandbox (`sandbox.enabled`) starts a background run without the seccomp filter of the foreground shell
// (run/shell.ts): a promotion would drop it.
test("sessão principal com o sandbox de runtime: não promove", () => {
	backgroundShell.set(starter);
	setActiveSandboxRuntime({ isEnabled: () => true } as unknown as SandboxRuntime);
	const waits = run("bash", { command: "sleep 240; ls" }, UI);
	assert.equal(waits.out?.block, true);
	assert.deepEqual(waits.input, { command: "sleep 240; ls" });
	setActiveSandboxRuntime({ isEnabled: () => false } as unknown as SandboxRuntime);
	assert.deepEqual(run("bash", { command: "sleep 240; ls" }, UI).input, {
		command: "sleep 240; ls",
		run_in_background: true,
	});
});

test("sessão principal: run wait é encurtado para 30 s; as outras ações não mudam", () => {
	assert.equal(MAIN_WAIT_S, 30);
	assert.equal(run("run", { action: "wait", id: "r1" }, UI).input.timeout_s, 30);
	assert.equal(run("run", { action: "wait", id: "r1", timeout_s: 900 }, UI).input.timeout_s, 30);
	assert.equal(run("run", { action: "wait", id: "r1", timeout_s: 5 }, UI).input.timeout_s, 5);
	assert.equal(run("run", { action: "wait", id: "r1", timeout_s: 0 }, UI).input.timeout_s, 30);
	assert.deepEqual(run("run", { action: "start", command: "sleep 900", await: true }, UI).input, {
		action: "start",
		command: "sleep 900",
		await: true,
	});
});

test("F22: sleep em segundo plano (&, ( … ) &, lista com &&, laço com &) não conta como espera em primeiro plano", () => {
	for (const c of [
		"sleep 90 &",
		"(sleep 90 && echo oi) &",
		"nohup sleep 120 > /dev/null 2>&1 &",
		"make && sleep 60 &",
		"while ! test -f x; do sleep 2; done &",
		"(while true; do sleep 60; done) &\necho ok",
		"sleep 90 & echo ok",
	])
		assert.equal(waitsInForeground(c), false, c);
	// `&&`, `>&`, `&>` e `&` entre aspas não são segundo plano; o que sobra em primeiro plano ainda conta.
	for (const c of [
		"sleep 90 && echo oi",
		"sleep 90 2>&1",
		"sleep 90 &> /dev/null",
		'echo "a & b"; sleep 90',
		"sleep 60 & sleep 60",
		"echo ok &\nsleep 45",
		"sleep 90 &&\nls",
		"sleep 90 |& cat",
	])
		assert.equal(waitsInForeground(c), true, c);
});

test("F22: sessão principal deixa passar (sleep 90 && cmd) &", () => {
	assert.equal(run("bash", { command: "(sleep 90 && cmd) &" }, UI).out, undefined);
});

// bash.mainGuard (decision B7): the numbers and the switch come from the settings; the defaults are 120 s and 600 s.
test("bash.mainGuard.timeoutSec e capSec mudam o padrão e o teto da sessão principal", () => {
	const settings = { bash: { mainGuard: { timeoutSec: 45, capSec: 200 } } };
	assert.equal(run("bash", { command: "make" }, UI, {}, settings).input.timeout, 45);
	assert.equal(run("bash", { command: "make", timeout: 200 }, UI, {}, settings).input.timeout, 200);
	const { out } = run("bash", { command: "make", timeout: 201 }, UI, {}, settings);
	assert.equal(out?.block, true);
	assert.match(out?.reason ?? "", /teto de 200s/);
});

test("bash.mainGuard: um padrão acima do teto vale o teto", () => {
	const settings = { bash: { mainGuard: { timeoutSec: 900, capSec: 300 } } };
	assert.equal(run("bash", { command: "make" }, UI, {}, settings).input.timeout, 300);
});

test("bash.mainGuard.enabled false desliga tudo: timeout, segundo plano, recusa de sleep e run wait", () => {
	const settings = { bash: { mainGuard: { enabled: false } } };
	backgroundShell.set(starter);
	const bash = run("bash", { command: "sleep 240; ls", timeout: 900 }, UI, {}, settings);
	assert.equal(bash.out, undefined);
	assert.deepEqual(bash.input, { command: "sleep 240; ls", timeout: 900 });
	backgroundShell.set(undefined);
	assert.equal(run("bash", { command: "sleep 240; ls", timeout: 900 }, UI, {}, settings).out, undefined);
	assert.equal(run("bash", { command: "make" }, UI, {}, settings).input.timeout, undefined);
	assert.equal(run("run", { action: "wait", id: "r1", timeout_s: 900 }, UI, {}, settings).input.timeout_s, 900);
});

test("bash.mainGuard: valores inválidos voltam ao padrão", () => {
	const settings = { bash: { mainGuard: { timeoutSec: 0, capSec: "x", enabled: "no" } } };
	assert.equal(run("bash", { command: "make" }, UI, {}, settings).input.timeout, 120);
	assert.equal(run("bash", { command: "make", timeout: 601 }, UI, {}, settings).out?.block, true);
});

/** Text of the result of one bash call the model makes in a real session with a UI, the run starter and the guard. */
async function sessionBashCall(command: string, options: HarnessOptions, start: StartBackground = starter) {
	backgroundShell.set(start);
	const harness = await createHarness({
		...options,
		extensionFactories: [...(options.extensionFactories ?? []), ext],
	});
	harnesses.push(harness);
	await harness.session.bindExtensions({ uiContext: createTestUiContext() });
	harness.setResponses([
		fauxAssistantMessage(fauxToolCall("bash", { command }), { stopReason: "toolUse" }),
		fauxAssistantMessage("done"),
	]);
	await harness.session.prompt("go");
	return getMessageText(getToolResult(harness, "bash"));
}

// Numa sessão real o guard lê a origem da ferramenta no registro da sessão (getAllTools), o mesmo que a dica lê. O bash
// é o da sessão (sem `tools`): um AgentTool passado em `tools` vira baseToolsOverride e não recebe o contexto.
test("sessão real: a espera do bash embutido roda em segundo plano", async () => {
	const started: string[] = [];
	const labels: Array<string | undefined> = [];
	const record: StartBackground = (command, _cwd, options) => {
		started.push(command);
		labels.push(options?.label);
		return starter();
	};
	const text = await sessionBashCall("sleep 60; ls", {}, record);
	assert.match(text, /^Command running in background with ID: r1\./);
	// The session's non-interactive prefix (export GIT_EDITOR=true ...) comes first, as in the foreground.
	assert.equal(started.length, 1);
	assert.match(started[0] ?? "", /^export GIT_EDITOR=true .*\nsleep 60; ls$/);
	// The run is named after the requested command, not after the prefix (Run section, finish notice).
	assert.deepEqual(labels, ["sleep 60; ls"]);
});

test("sessão real: a espera do bash de uma extensão é recusada com a saída, sem rodar", async () => {
	let ran = false;
	const replacedBash = (nycode: ExtensionAPI) => {
		nycode.registerTool({
			name: "bash",
			label: "bash",
			description: "Runs a command on another host.",
			parameters: Type.Object({ command: Type.String() }),
			execute: async () => {
				ran = true;
				return { content: [{ type: "text", text: "ran" }], details: {} };
			},
		});
	};
	const text = await sessionBashCall("sleep 60; ls", { extensionFactories: [replacedBash] });
	assert.match(text, /^bash: este comando espera em primeiro plano .*run start \{command, await: true\}/);
	assert.equal(ran, false);
});
