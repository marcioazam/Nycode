// Ported from the pre-migration harness: claude-home/bin/tests/gates/completion-gate.test.ts (14 cases; the kill-switch half
// of the plan-mode case now goes through the handler and `harness.completionGate` / NYCODE_COMPLETION_GATE).
import { strict as assert } from "node:assert";
import { afterEach, describe, it } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import completionGateExtension, {
	decideCompletionGate,
	isCheckCommand,
	keptAnswer,
	shouldRemindToVerify,
	VERIFY_REMINDER,
	VERIFY_REMINDER_MIN_CALLS,
} from "../../../src/extensions/completion-gate/index.ts";

describe("completion-gate", () => {
	type Entry = Record<string, unknown>;
	let n = 0;
	const id = () => `e${++n}`;
	const user = (text = "faça"): Entry => ({ type: "message", id: id(), message: { role: "user", content: text } });
	const say = (text: string, stopReason = "stop", ...more: string[]): Entry => ({
		type: "message",
		id: id(),
		message: { role: "assistant", content: [text, ...more].map((t) => ({ type: "text", text: t })), stopReason },
	});
	const call = (name: string, args: Record<string, unknown>, callId = `c${n + 1}`): Entry => ({
		type: "message",
		id: id(),
		message: { role: "assistant", content: [{ type: "toolCall", id: callId, name, arguments: args }] },
	});
	const result = (callId: string, toolName: string, isError = false, text = "ok"): Entry => ({
		type: "message",
		id: id(),
		message: { role: "toolResult", toolCallId: callId, toolName, isError, content: [{ type: "text", text }] },
	});
	const edit = (path: string): Entry => call("edit", { path, edits: [] });
	const bash = (command: string, callId: string, isError = false): Entry[] => [
		call("bash", { command }, callId),
		result(callId, "bash", isError),
	];
	it("sem edição: nada a fazer", () => {
		assert.equal(decideCompletionGate([user(), say("oi")]).action, "none");
	});

	it("código editado sem checagem: bloqueia citando o arquivo", () => {
		const d = decideCompletionGate([user(), edit("src/a.py"), say("pronto")]);
		assert.equal(d.action, "block");
		assert.deepEqual(d.files, ["src/a.py"]);
		assert.match(d.message ?? "", /src\/a\.py/);
		assert.match(d.message ?? "", /once per turn/);
	});

	it("checagem aprovada depois da edição: libera", () => {
		const d = decideCompletionGate([user(), edit("a.go"), ...bash("cd x && go test ./...", "b1"), say("ok")]);
		assert.equal(d.action, "none");
	});

	it("checagem que falhou não conta", () => {
		const d = decideCompletionGate([user(), edit("a.ts"), ...bash("npm run typecheck", "b1", true), say("ok")]);
		assert.equal(d.action, "block");
	});

	it("checagem antes da última edição não conta", () => {
		const d = decideCompletionGate([user(), edit("a.rs"), ...bash("cargo test", "b1"), edit("b.rs"), say("ok")]);
		assert.equal(d.action, "block");
		assert.deepEqual(d.files, ["a.rs", "b.rs"]);
	});

	it("bash que não é checagem não conta", () => {
		const d = decideCompletionGate([user(), edit("a.py"), ...bash("ls -la && cat a.py", "b1"), say("ok")]);
		assert.equal(d.action, "block");
	});

	it("só docs e config: nada a fazer", () => {
		const d = decideCompletionGate([
			user(),
			edit("README.md"),
			call("write", { path: "c.json", content: "{}" }),
			say("ok"),
		]);
		assert.equal(d.action, "none");
	});

	it("gate-runner depois da edição libera (single e tasks)", () => {
		const single = decideCompletionGate([
			user(),
			edit("a.py"),
			call("subagent", { agent: "gate-runner", task: "x" }, "s1"),
			result("s1", "subagent"),
			say("ok"),
		]);
		assert.equal(single.action, "none");
		const many = decideCompletionGate([
			user(),
			edit("a.py"),
			call("subagent", { tasks: [{ agent: "gate-runner", task: "x" }] }, "s2"),
			result("s2", "subagent"),
			say("ok"),
		]);
		assert.equal(many.action, "none");
	});

	it("bloqueia uma vez por turno e rearma no turno seguinte", () => {
		const blocked: Entry = { type: "custom", id: id(), customType: "completion-gate", data: {} };
		const turn = [user(), edit("a.py"), say("ok"), blocked, say("adiado: verifico antes do commit")];
		assert.equal(decideCompletionGate(turn).action, "none");
		assert.equal(decideCompletionGate([...turn, user("mais"), edit("b.py"), say("ok")]).action, "block");
	});

	it("edição de turno anterior não bloqueia o turno atual", () => {
		assert.equal(
			decideCompletionGate([user(), edit("a.py"), say("ok"), user("pergunta"), say("resposta")]).action,
			"none",
		);
	});

	it("isCheckCommand: checagens reais em qualquer segmento, atrás de wrappers", () => {
		for (const c of [
			"pytest -q",
			"cd x && go test ./...",
			"python3 -m unittest test_a.py",
			"uv run --with hcl2 pytest",
			"npm run typecheck",
			"node --experimental-strip-types --test a.test.ts",
			"FOO=1 timeout 60 cargo test",
			"./gradlew test",
			"python3 scripts/checks/check-instructions.py",
			"npx tsc --noEmit",
			"make check 2>&1",
			"ls; ruff check .",
			"bash -n x.sh",
			"(cd sub && pytest)",
		])
			assert.equal(isCheckCommand(c), true, c);
	});

	it("isCheckCommand: menção de ferramenta não é checagem", () => {
		for (const c of [
			"rg pytest .",
			"cat eslint.config.js",
			"grep -n tsc package.json",
			"python3 x.py",
			"echo go test",
			"ls tests/",
		])
			assert.equal(isCheckCommand(c), false, c);
	});

	// Quality audit 2026-12-01, Q-01: the gate read only `isError`, which a pipe or `echo EXIT=$?` resets to 0.
	describe("evidence over status", () => {
		const checked = (command: string, text: string, isError = false): Entry[] => [
			call("bash", { command }, "b9"),
			result("b9", "bash", isError, text),
		];
		const gate = (text: string): Entry[] => [
			call("subagent", { agent: "gate-runner", task: "run the gate" }, "g1"),
			result("g1", "subagent", false, text),
		];

		it("a piped check whose output shows a failure does not count, and the message names it", () => {
			const d = decideCompletionGate([
				user(),
				edit("src/a.ts"),
				...checked(
					"npx vitest --run 2>&1 | tail -20",
					" Test Files  1 failed | 3 passed (4)\n Tests  3 failed | 9 passed (12)",
				),
				say("pronto"),
			]);
			assert.equal(d.action, "block");
			assert.match(d.message ?? "", /npx vitest --run 2>&1 \| tail -20/);
			assert.match(d.message ?? "", /output shows `1 failed`/);
		});

		it("failure markers of the common runners count when the status is masked", () => {
			for (const text of [
				"src/a.ts(3,1): error TS2322: Type 'string' is not assignable",
				"test result: FAILED. 1 passed; 2 failed",
				"--- FAIL: TestA (0.00s)",
				"FAIL\tgithub.com/x/y\t0.01s",
				"==== 2 failed, 10 passed in 1.20s ====",
				"Found 4 errors in 2 files.",
				"# pass 3\n# fail 1",
				"npm ERR! code ELIFECYCLE",
				// Code review of the audit PR: quiet and non-vitest summaries were not recognised.
				"1 failed, 2 passed in 0.03s",
				"FAILED tests/x.py::test_a - assert 1 == 2",
				"Tests:       1 failed, 1 total",
				"error[E0425]: cannot find value `x` in this scope",
				"error: could not compile `app` (bin) due to 1 previous error",
				"✖ 3 problems (3 errors, 0 warnings)",
				"[INFO] BUILD FAILURE",
			])
				assert.equal(
					decideCompletionGate([user(), edit("a.py"), ...checked("make check 2>&1 | tail -5", text)]).action,
					"block",
					text,
				);
		});

		it("a green piped check still counts (no marker, or a zero count)", () => {
			for (const text of [
				" Tests  12 passed (12)",
				"# tests 4\n# pass 4\n# fail 0",
				"Found 0 errors. Watching for file changes.",
				"==== 10 passed in 1.20s ====",
				"Tests:       0 failed, 4 passed, 4 total",
				"test result: ok. 3 passed; 0 failed; 0 ignored",
				"✖ 0 problems",
			])
				assert.equal(
					decideCompletionGate([user(), edit("a.py"), ...checked("npm test 2>&1 | tail -5", text)]).action,
					"none",
					text,
				);
		});

		it("with pipefail the status is trusted, so the output is not scanned", () => {
			const d = decideCompletionGate([
				user(),
				edit("a.ts"),
				...checked("set -o pipefail; npm test 2>&1 | tail -5", "fixture prints: Tests 1 failed"),
			]);
			assert.equal(d.action, "none");
		});

		it("an unmasked check is judged by its status alone", () => {
			const d = decideCompletionGate([user(), edit("a.ts"), ...checked("npm test", "snapshot: Tests 1 failed")]);
			assert.equal(d.action, "none");
		});

		it("a printed non-zero EXIT=$? does not count, a zero one does", () => {
			const red = decideCompletionGate([user(), edit("a.ts"), ...checked("npm run check; echo EXIT=$?", "EXIT=2")]);
			assert.equal(red.action, "block");
			assert.match(red.message ?? "", /EXIT=2/);
			const green = decideCompletionGate([
				user(),
				edit("a.ts"),
				...checked("npm run check; echo EXIT=$?", "EXIT=0"),
			]);
			assert.equal(green.action, "none");
			const masked = decideCompletionGate([user(), edit("a.ts"), ...checked("npm test || true", "Tests 1 failed")]);
			assert.equal(masked.action, "block");
		});

		it("a gate-runner that reports a non-zero exit does not count; an all-zero report does", () => {
			for (const text of [
				"status: complete\nnpm run check EXIT=1",
				'[{"name":"test","exit":2,"secs":40}]',
				"- lint: exit: 1",
			])
				assert.equal(decideCompletionGate([user(), edit("a.ts"), ...gate(text)]).action, "block", text);
			const green = decideCompletionGate([
				user(),
				edit("a.ts"),
				...gate('status: complete\ncheck EXIT=0\n[{"name":"test","exit":0}]'),
			]);
			assert.equal(green.action, "none");
		});

		it("scanning a huge blank output of a masked check stays linear", () => {
			const start = performance.now();
			const d = decideCompletionGate([user(), edit("a.ts"), ...checked("npm test | tail", " \n".repeat(200_000))]);
			assert.equal(d.action, "none");
			assert.ok(performance.now() - start < 200);
		});

		it("a check that failed with an error status is named in the message", () => {
			const d = decideCompletionGate([user(), edit("a.ts"), ...checked("npm run typecheck", "boom", true)]);
			assert.equal(d.action, "block");
			assert.match(d.message ?? "", /`npm run typecheck` did not pass/);
		});

		it("a later passing check after a red one releases", () => {
			const d = decideCompletionGate([
				user(),
				edit("a.ts"),
				...checked("npm test | tail", "Tests 1 failed"),
				call("bash", { command: "npm test" }, "b10"),
				result("b10", "bash", false, "Tests 4 passed"),
			]);
			assert.equal(d.action, "none");
		});
	});

	describe("scratch files", () => {
		it("a code file in a temp directory outside the session directory is not a code edit", () => {
			const d = decideCompletionGate([user(), edit("/tmp/probe/measure.py"), say("ok")], "/home/u/repo");
			assert.equal(d.action, "none");
		});

		it("inside a session that runs in the temp directory it still counts", () => {
			const d = decideCompletionGate([user(), edit("/tmp/work/src/a.py"), say("ok")], "/tmp/work");
			assert.equal(d.action, "block");
		});

		it("macOS /private aliases of the temp directories are the same directory", () => {
			assert.equal(decideCompletionGate([user(), edit("/private/tmp/probe/a.py")], "/Users/u/repo").action, "none");
			assert.equal(decideCompletionGate([user(), edit("/tmp/p/src/a.ts")], "/private/tmp/p").action, "block");
		});

		it("another checkout and relative paths still count", () => {
			assert.equal(decideCompletionGate([user(), edit("/home/u/other/a.ts")], "/home/u/repo").action, "block");
			assert.equal(decideCompletionGate([user(), edit("src/a.ts")], "/home/u/repo").action, "block");
		});
	});

	it("plan mode desliga", () => {
		const planOn: Entry = { type: "custom", id: id(), customType: "plan-mode", data: { enabled: true } };
		assert.equal(decideCompletionGate([planOn, user(), edit("a.py"), say("ok")]).action, "none");
	});

	it("isCheckCommand: entrada adversarial termina rápido (sem ReDoS)", () => {
		for (const prefix of ["systemd-run", "uv run"]) {
			const start = performance.now();
			assert.equal(isCheckCommand(`${prefix}${" a".repeat(5000)}`), false);
			assert.ok(performance.now() - start < 50);
		}
		assert.equal(isCheckCommand("systemd-run --user -- pytest"), true);
		// CodeQL js/redos (PR #66): a alternativa `node` era exponencial em 'node ' + '-- -'×n (22 repetições ~20 ms).
		const start = performance.now();
		assert.equal(isCheckCommand(`node ${"-- -".repeat(40)} x`), false);
		assert.ok(performance.now() - start < 50);
		for (const c of [
			"node --test",
			"node --experimental-strip-types --test a.ts",
			"node --max-old-space-size=4096 --test",
		]) {
			assert.equal(isCheckCommand(c), true, c);
		}
		assert.equal(isCheckCommand("node a.js --test"), false);
	});

	const ctxFor = (entries: Entry[]) => ({ cwd: "/home/u/repo", sessionManager: { getBranch: () => entries } });

	// Minimal shape of the gate result the tests poke (the handler may also return undefined).
	interface GateOutcome {
		continue?: boolean;
		entries?: Array<{ customType?: string; type?: string }>;
	}

	type Handler<T> = (event: unknown, ctx: unknown) => Promise<T | undefined>;

	function register<T>(settings: unknown, eventName: string): Handler<T> {
		const handlers = new Map<string, Handler<T>>();
		completionGateExtension({
			getSettings: () => settings,
			on: (name: string, fn: Handler<T>) => {
				handlers.set(name, fn);
			},
		} as unknown as ExtensionAPI);
		const handler = handlers.get(eventName);
		if (!handler) throw new Error(`handler not registered: ${eventName}`);
		return handler;
	}

	const load = (settings: unknown): Handler<GateOutcome> => register<GateOutcome>(settings, "agent_before_settle");

	describe("completion-gate handler", () => {
		afterEach(() => {
			delete process.env.NYCODE_COMPLETION_GATE;
			delete process.env.NYCODE_SUBAGENT;
		});
		const turn = () => [user(), edit("a.py"), say("ok")];

		it("blocks and continues with the gate entries when code was edited without a check", async () => {
			const out = await load({})({ entries: [] }, ctxFor(turn()));
			assert.equal(out?.continue, true);
			assert.equal(out?.entries?.[0]?.customType, "completion-gate");
			assert.equal(out?.entries?.[1]?.type, "custom_message");
		});

		it("harness.completionGate=false and NYCODE_COMPLETION_GATE=0 turn it off; the variable wins over the setting", async () => {
			assert.equal(await load({ harness: { completionGate: false } })({ entries: [] }, ctxFor(turn())), undefined);
			process.env.NYCODE_COMPLETION_GATE = "0";
			assert.equal(await load({})({ entries: [] }, ctxFor(turn())), undefined);
			process.env.NYCODE_COMPLETION_GATE = "1";
			assert.equal(
				(await load({ harness: { completionGate: false } })({ entries: [] }, ctxFor(turn())))?.continue,
				true,
			);
		});

		it("registers nothing inside a subagent worker", () => {
			process.env.NYCODE_SUBAGENT = "1";
			let registered = false;
			completionGateExtension({
				getSettings: () => ({}),
				on: () => {
					registered = true;
				},
			} as unknown as ExtensionAPI);
			assert.equal(registered, false);
		});

		it("fails open when the branch cannot be read", async () => {
			assert.equal(await load({})({ entries: [] }, {}), undefined);
		});
	});

	describe("WP-11 hardening (#48/#100): exit masking and gate-runner verification", () => {
		const resultText = (callId: string, toolName: string, text: string, isError = false): Entry => ({
			type: "message",
			id: id(),
			message: { role: "toolResult", toolCallId: callId, toolName, isError, content: [{ type: "text", text }] },
		});

		// Masked commands (pipe without pipefail, `|| true`) still count as checks and are judged on their output
		// (ADR-0016, Q-01); the Q-01 tests above cover that contract.
		it("rejects bash check whose output carries EXIT=1 while accepting EXIT=0", () => {
			const bad = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("bash", { command: "pytest" }, "b1"),
				resultText("b1", "bash", "1 failed\nEXIT=1"),
				say("ok"),
			]);
			assert.equal(bad.action, "block");

			const ok = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("bash", { command: "pytest" }, "b2"),
				resultText("b2", "bash", "10 passed\nEXIT=0"),
				say("ok"),
			]);
			assert.equal(ok.action, "none");
		});

		it("rejects gate-runner background launch stubs and failing/incomplete reports", () => {
			for (const badOutput of [
				"Started background run bg-123 (gate-runner); wait for completion.",
				"incomplete\nunit: EXIT=1",
				'complete\n{"name":"test","exit":1}',
				"Agent failed: timeout",
				"check timed out after 60s",
				"   ",
			]) {
				const d = decideCompletionGate([
					user(),
					edit("src/a.py"),
					call("subagent", { agent: "gate-runner", task: "verify" }, "g1"),
					resultText("g1", "subagent", badOutput),
					say("ok"),
				]);
				assert.equal(d.action, "block", badOutput);
			}

			const ok = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "g2"),
				resultText("g2", "subagent", "complete\nunit: EXIT=0"),
				say("ok"),
			]);
			assert.equal(ok.action, "none");
		});

		it("accepts green subagent-background gate-runner completion after edit and blocks red completion", () => {
			const green = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg1"),
				resultText("bg1", "subagent", "Started background run bg-1 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					details: { agent: "gate-runner" },
					content: "complete\nunit: EXIT=0",
				},
				say("ok"),
			]);
			assert.equal(green.action, "none");

			const red = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg2"),
				resultText("bg2", "subagent", "Started background run bg-2 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					details: { agent: "gate-runner" },
					content: "incomplete\nunit: EXIT=1",
				},
				say("ok"),
			]);
			assert.equal(red.action, "block");
		});

		it("C5: parses real subagent-background headers, rejects failed/incomplete/partial/stale runs, and allows passing bash test titles mentioning EXIT=1", () => {
			// Real background completion format with state=failed must block even if body looks benign.
			const bgFailed = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg3"),
				resultText("bg3", "subagent", "Started background run bg-3 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					content: "Background subagent run bg-3 (gate-runner) failed after 1 turns.\n\ncomplete",
				},
				say("ok"),
			]);
			assert.equal(bgFailed.action, "block");

			// Real background completion format with state=done but incomplete body must block.
			const bgIncomplete = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg4"),
				resultText("bg4", "subagent", "Started background run bg-4 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					content: "Background subagent run bg-4 (gate-runner) done after 2 turns.\n\nincomplete\nmissing check",
				},
				say("ok"),
			]);
			assert.equal(bgIncomplete.action, "block");

			// Real background completion with [Output is partial: ...] must block.
			const bgPartial = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg5"),
				resultText("bg5", "subagent", "Started background run bg-5 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					content:
						'Background subagent run bg-5 (gate-runner) done after 2 turns.\n\ncomplete\n\n[Output is partial: the run stopped at its maxTurns limit. Resume it with {resume: "bg-5", task: "..."} to continue.]',
				},
				say("ok"),
			]);
			assert.equal(bgPartial.action, "block");

			// Stale prior-turn background completion (no launch in this turn) must NOT clear edits made this turn.
			const bgStale = decideCompletionGate([
				user("turn 1"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg-old"),
				resultText("bg-old", "subagent", "Started background run bg-old (gate-runner)"),
				user("turn 2"),
				edit("src/b.py"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					content: "Background subagent run bg-old (gate-runner) done after 1 turns.\n\ncomplete\nunit: EXIT=0",
				},
				say("ok"),
			]);
			assert.equal(bgStale.action, "block");

			// Real background completion launched AFTER edit with state=done and green body must pass.
			const bgRealGreen = decideCompletionGate([
				user(),
				edit("src/a.py"),
				call("subagent", { agent: "gate-runner", task: "verify" }, "bg6"),
				resultText("bg6", "subagent", "Started background run bg-6 (gate-runner)"),
				{
					type: "custom_message",
					id: id(),
					customType: "subagent-background",
					content: "Background subagent run bg-6 (gate-runner) done after 1 turns.\n\ncomplete\nunit: EXIT=0",
				},
				say("ok"),
			]);
			assert.equal(bgRealGreen.action, "none");

			// Passing bash test output that mentions EXIT=1 inside a test description must NOT false-block.
			const bashTestTitle = decideCompletionGate([
				user(),
				edit("src/a.ts"),
				call("bash", { command: "npx vitest run test/a.test.ts" }, "b3"),
				resultText(
					"b3",
					"bash",
					" ✓ rejects bash check whose output carries EXIT=1 while accepting EXIT=0\n1 passed",
				),
				say("ok"),
			]);
			assert.equal(bashTestTitle.action, "none");
		});
	});

	describe("verification reminder (H-N1', top-level headless only, on by default)", () => {
		afterEach(() => {
			delete process.env.NYCODE_VERIFY_REMINDER;
			delete process.env.NYCODE_COMPLETION_GATE;
			delete process.env.NYCODE_SUBAGENT_DEPTH;
		});
		const headless = (entries: Entry[], hasUI = false) => ({
			cwd: "/home/u/repo",
			hasUI,
			sessionManager: { getBranch: () => entries },
		});
		// `n` assistant messages in the turn: n - 1 tool calls (each with its result) and the final answer.
		const turnOf = (n: number): Entry[] => [
			user(),
			...Array.from({ length: n - 1 }, (_, i) => bash("ls /app", `r${i}`)).flat(),
			say("done"),
		];
		const worked = (): Entry[] => turnOf(VERIFY_REMINDER_MIN_CALLS);
		const reminder: Entry = { type: "custom", customType: "verify-reminder", data: {} };
		const off = { harness: { verifyReminder: false } };
		const DONE = { entries: [], outcome: "completed" };

		it("asks once in a turn that called a tool", () => {
			assert.equal(shouldRemindToVerify(worked()), true);
			const reminded = [...worked(), { type: "custom", customType: "verify-reminder", data: {} }, say("ok")];
			assert.equal(shouldRemindToVerify(reminded), false);
		});

		it("needs at least 8 assistant messages in the current turn, not counted from earlier turns", () => {
			assert.equal(VERIFY_REMINDER_MIN_CALLS, 8);
			assert.equal(shouldRemindToVerify(turnOf(7)), false);
			assert.equal(shouldRemindToVerify(turnOf(8)), true);
			assert.equal(shouldRemindToVerify([...turnOf(7), ...turnOf(7)]), false);
			assert.equal(shouldRemindToVerify([...turnOf(9), ...turnOf(8)]), true);
			const noTools = [user(), ...Array.from({ length: 8 }, () => say("a"))];
			assert.equal(shouldRemindToVerify(noTools), false);
		});

		it("does not ask without a tool call in the turn, after a completion-gate block, or in plan mode", () => {
			assert.equal(shouldRemindToVerify([user(), say("oi")]), false);
			assert.equal(shouldRemindToVerify([...turnOf(8), user("de novo"), say("b")]), false);
			const gated = [...worked(), { type: "custom", customType: "completion-gate", data: { files: [] } }, say("ok")];
			assert.equal(shouldRemindToVerify(gated), false);
			const plan = [{ type: "custom", customType: "plan-mode", data: { enabled: true } }, ...worked()];
			assert.equal(shouldRemindToVerify(plan), false);
		});

		it("continues the turn with the reminder entries by default, headless and top-level", async () => {
			const out = await load({})(DONE, headless(worked()));
			assert.equal(out?.continue, true);
			assert.equal(out?.entries?.[0]?.customType, "verify-reminder");
			assert.equal(out?.entries?.[1]?.type, "custom_message");
			assert.equal((out?.entries?.[1] as { content?: string } | undefined)?.content, VERIFY_REMINDER);
		});

		it("stays off when switched off, with a UI, inside a subagent depth and in plan mode", async () => {
			assert.equal(await load(off)(DONE, headless(worked())), undefined);
			process.env.NYCODE_VERIFY_REMINDER = "0";
			assert.equal(await load({})(DONE, headless(worked())), undefined);
			delete process.env.NYCODE_VERIFY_REMINDER;
			assert.equal(await load({})(DONE, headless(worked(), true)), undefined);
			process.env.NYCODE_SUBAGENT_DEPTH = "1";
			assert.equal(await load({})(DONE, headless(worked())), undefined);
			delete process.env.NYCODE_SUBAGENT_DEPTH;
			const plan = [{ type: "custom", customType: "plan-mode", data: { enabled: true } }, ...worked()];
			assert.equal(await load({})(DONE, headless(plan)), undefined);
		});

		it("NYCODE_VERIFY_REMINDER wins over the setting both ways", async () => {
			process.env.NYCODE_VERIFY_REMINDER = "1";
			assert.equal((await load(off)(DONE, headless(worked())))?.entries?.[0]?.customType, "verify-reminder");
			process.env.NYCODE_VERIFY_REMINDER = "0";
			assert.equal(await load({ harness: { verifyReminder: true } })(DONE, headless(worked())), undefined);
		});

		it("stays off after a run that ended in an error or an abort", async () => {
			for (const outcome of ["error", "aborted"]) {
				assert.equal(await load({})({ entries: [], outcome }, headless(worked())), undefined, outcome);
			}
		});

		it("stays off in a turn shorter than the minimum, with every other condition met", async () => {
			assert.equal(await load({})(DONE, headless(turnOf(7))), undefined);
			assert.equal((await load({})(DONE, headless(turnOf(8))))?.entries?.[0]?.customType, "verify-reminder");
		});

		it("does not ask a second time in the same turn", async () => {
			const first = await load({})(DONE, headless(worked()));
			assert.equal(first?.entries?.[0]?.customType, "verify-reminder");
			assert.equal(await load({})(DONE, headless([...worked(), reminder, say("ok")])), undefined);
		});

		it("lets the completion gate block first, and still asks when only the gate is switched off", async () => {
			const edited = [user(), edit("a.py"), ...turnOf(7).slice(1)];
			assert.equal((await load({})(DONE, headless(edited)))?.entries?.[0]?.customType, "completion-gate");
			process.env.NYCODE_COMPLETION_GATE = "0";
			assert.equal((await load({})(DONE, headless(edited)))?.entries?.[0]?.customType, "verify-reminder");
		});

		it("does not ask after a gate block in the same turn", async () => {
			const gated = [...turnOf(8), { type: "custom", customType: "completion-gate", data: {} }, say("ok")];
			assert.equal(await load({})(DONE, headless(gated)), undefined);
		});

		describe("keptAnswer", () => {
			const asked = (text = "done"): Entry[] => [...turnOf(8).slice(0, -1), say(text), reminder];
			it("returns the answer for a reply that is only OK", () => {
				for (const r of ["OK", "ok", " Ok. ", "`OK`", "**OK**", '"OK"', "'ok'", "OK!", "\nOK\n", "*`ok`*."])
					assert.equal(keptAnswer(asked(), r), "done", JSON.stringify(r));
			});
			it("refuses anything else", () => {
				for (const r of ["", "  ", "OK, done", "Not OK", "OKAY", "OK.!", "OK OK", "OK\nthanks", "O K", "0K", "yes"])
					assert.equal(keptAnswer(asked(), r), undefined, JSON.stringify(r));
			});
			it("needs a reminder in the turn and no user message after it", () => {
				assert.equal(keptAnswer(turnOf(8), "OK"), undefined);
				assert.equal(keptAnswer([...asked(), user("next")], "OK"), undefined);
				assert.equal(keptAnswer([...asked(), user("next"), say("b")], "OK"), undefined);
			});
			it("gives undefined when the previous answer has no text", () => {
				assert.equal(keptAnswer(asked(""), "OK"), undefined);
				assert.equal(keptAnswer(asked("  \n"), "OK"), undefined);
				assert.equal(
					keptAnswer([user(), ...bash("ls", "x"), call("bash", { command: "ls" }, "y"), reminder], "OK"),
					undefined,
				);
			});
			it("takes the last final answer of the turn, also one given after the reminder", () => {
				const before = [user(), say("EARLIER"), ...bash("ls", "x"), say("LAST"), reminder, ...bash("ls", "y")];
				assert.equal(keptAnswer(before, "OK"), "LAST");
				const gated = [...before, say("FIXED"), { ...reminder, customType: "completion-gate" }];
				assert.equal(keptAnswer(gated, "OK"), "FIXED"); // the completion gate asked after the reminder
				const aside = say("let me look", "toolUse"); // text next to a tool call is not an answer
				assert.equal(keptAnswer([...before, aside], "OK"), "LAST");
			});
			it("joins the text blocks of that answer as the print mode does", () => {
				assert.equal(keptAnswer([...turnOf(8), say("a", "stop", "b"), reminder], "OK"), "a\nb");
			});
		});

		describe("message_end handler", () => {
			const usage = { input: 1, output: 2, cost: { total: 0.5 } };
			const thinking = { type: "thinking", thinking: "hm" };
			const msg = (over: Record<string, unknown> = {}) => ({
				role: "assistant",
				content: [thinking, { type: "text", text: "OK" }],
				usage,
				stopReason: "stop",
				model: "m",
				...over,
			});
			type Out = { message?: Record<string, unknown> };
			const run = (message: unknown, entries: Entry[], reads: { n: number } = { n: 0 }) =>
				register<Out>({}, "message_end")(
					{ type: "message_end", message },
					{
						sessionManager: {
							getBranch: () => {
								reads.n++;
								return entries;
							},
						},
					},
				);
			const asked = [...turnOf(8), reminder];

			it("swaps the text for the kept answer and keeps the other blocks, usage and stop reason", async () => {
				const out = await run(msg(), asked);
				assert.deepEqual(out?.message?.content, [thinking, { type: "text", text: "done" }]);
				assert.equal(out?.message?.usage, usage);
				assert.deepEqual({ ...out?.message, content: 0 }, { ...msg(), content: 0 });
				assert.equal(out?.message?.stopReason, "stop");
			});
			it("does nothing for other stop reasons, roles, replies and turns", async () => {
				for (const stopReason of ["toolUse", "length", "error"])
					assert.equal(await run(msg({ stopReason }), asked), undefined, stopReason);
				assert.equal(await run(msg({ role: "user" }), asked), undefined);
				assert.equal(await run(msg({ content: [{ type: "text", text: "OK, done" }] }), asked), undefined);
				assert.equal(await run(msg(), turnOf(8)), undefined);
				assert.equal(await run(msg(), [...asked, user("next")]), undefined);
			});
			it("tests the reply before it reads the branch, and fails open", async () => {
				const reads = { n: 0 };
				await run(msg({ content: [{ type: "text", text: "all good" }] }), asked, reads);
				await run(msg({ stopReason: "toolUse" }), asked, reads);
				assert.equal(reads.n, 0);
				const broken = register<Out>({}, "message_end");
				const bad = {
					sessionManager: {
						getBranch: () => {
							throw new Error("x");
						},
					},
				};
				assert.equal(await broken({ message: msg() }, bad), undefined);
			});
		});
	});
});
