import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, test } from "vitest";
import { ENV_AGENT_DIR } from "../../src/config.ts";
import type { ExtensionAPI } from "../../src/core/extensions/types.ts";
import { setCompleteBackend } from "../../src/extensions/_shared/model/model-complete.ts";
import { setManagedSettingsPath } from "../../src/extensions/_shared/settings/managed-settings.ts";
import goalExtension from "../../src/extensions/goal/index.ts";
import {
	isVerifyCommandTrusted,
	runVerifyCommand,
	trustKey,
	trustVerifyCommand,
	VERIFY_OUTPUT_CAP_BYTES,
	verifyTrustStorePath,
} from "../../src/extensions/goal/verify-command.ts";

const rootTmp = mkdtempSync(join(tmpdir(), "goal-verify-trust-"));
const savedEnv = { home: process.env.HOME, agentDir: process.env[ENV_AGENT_DIR] };

beforeAll(() => {
	process.env.HOME = rootTmp;
	process.env[ENV_AGENT_DIR] = join(rootTmp, "agent");
	setManagedSettingsPath(join(rootTmp, "managed-settings.json"));
});

afterEach(() => {
	setCompleteBackend(null);
});

afterAll(() => {
	setManagedSettingsPath(undefined);
	if (savedEnv.home === undefined) delete process.env.HOME;
	else process.env.HOME = savedEnv.home;
	if (savedEnv.agentDir === undefined) delete process.env[ENV_AGENT_DIR];
	else process.env[ENV_AGENT_DIR] = savedEnv.agentDir;
	rmSync(rootTmp, { recursive: true, force: true });
});

describe("goal verify-command trust store & execution", () => {
	test("trustKey normalizes symlinks with realpathSync and trust store enforces 0o600 & symlink refusal", () => {
		const realWorkspace = join(rootTmp, "ws-real");
		const linkWorkspace = join(rootTmp, "ws-link");
		mkdirSync(realWorkspace, { recursive: true });
		symlinkSync(realWorkspace, linkWorkspace);

		const storePath = join(rootTmp, "trust-store-test.json");
		assert.equal(trustKey(realWorkspace, "  echo ok  "), trustKey(linkWorkspace, "echo ok"));
		assert.equal(isVerifyCommandTrusted(realWorkspace, "echo ok", storePath), false);

		trustVerifyCommand(realWorkspace, "echo ok", storePath);
		assert.equal(statSync(storePath).mode & 0o777, 0o600);
		assert.equal(isVerifyCommandTrusted(linkWorkspace, "echo ok", storePath), true);

		// Symlinked trust store is refused fail-closed
		const fakeTarget = join(rootTmp, "target.json");
		writeFileSync(fakeTarget, JSON.stringify({ version: 1, trusted: [trustKey(realWorkspace, "echo ok")] }));
		const symStore = join(rootTmp, "sym-trust.json");
		symlinkSync(fakeTarget, symStore);
		assert.equal(isVerifyCommandTrusted(realWorkspace, "echo ok", symStore), false);
		assert.throws(() => trustVerifyCommand(realWorkspace, "echo ok", symStore), /Refusing symlink/);
	});

	test("runVerifyCommand fails closed when untrusted, caps output at 16 KiB, and kills process group on abort", async () => {
		const ws = join(rootTmp, "ws-run");
		mkdirSync(ws, { recursive: true });
		const storePath = join(rootTmp, "run-trust.json");

		// Untrusted command never executes
		const untrusted = await runVerifyCommand({
			cwd: ws,
			command: "echo SHOULD_NOT_RUN",
			storePath,
		});
		assert.deepEqual(untrusted, { kind: "untrusted", command: "echo SHOULD_NOT_RUN" });

		// Trusted command > 16 KiB gets capped cleanly
		const bigCmd = "node -e \"process.stdout.write('A'.repeat(40000))\"";
		trustVerifyCommand(ws, bigCmd, storePath);
		const passed = await runVerifyCommand({ cwd: ws, command: bigCmd, storePath });
		assert.equal(passed.kind, "passed");
		if (passed.kind === "passed") {
			assert.ok(Buffer.byteLength(passed.outputExcerpt, "utf-8") <= VERIFY_OUTPUT_CAP_BYTES);
			assert.match(passed.outputExcerpt, /truncated to 16384 bytes/);
		}

		// Timeout kills command and reports timedOut: true
		const slowCmd = 'node -e "setTimeout(() => {}, 10000)"';
		trustVerifyCommand(ws, slowCmd, storePath);
		const timedOut = await runVerifyCommand({ cwd: ws, command: slowCmd, timeoutMs: 150, storePath });
		assert.equal(timedOut.kind, "failed");
		if (timedOut.kind === "failed") {
			assert.equal(timedOut.timedOut, true);
		}
	});

	test("failing --verify short-circuits before calling the LLM evaluator", async () => {
		const ws = join(rootTmp, "ws-short-circuit");
		mkdirSync(ws, { recursive: true });

		let llmCalls = 0;
		setCompleteBackend(async () => {
			llmCalls += 1;
			return {
				role: "assistant",
				content: [{ type: "text", text: '{"ok": true, "reason": "should not be called"}' }],
				api: "anthropic-messages",
				provider: "anthropic",
				model: "claude-haiku-5-5",
				usage: {
					input: 1,
					output: 1,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 2,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "stop",
				timestamp: Date.now(),
			};
		});

		const handlers: Record<string, Array<(payload: unknown, ctx: unknown) => unknown>> = {};
		const sent: Array<{ content: string; options: unknown }> = [];
		const notes: Array<{ text: string; level: string }> = [];
		const branch: unknown[] = [];
		let goalCmd: { handler: (args: string, ctx: unknown) => Promise<void> } | undefined;

		const fakeApi = {
			registerCommand: (_name: string, def: { handler: (args: string, ctx: unknown) => Promise<void> }) => {
				goalCmd = def;
			},
			registerMessageRenderer: () => {},
			on: (event: string, fn: (payload: unknown, ctx: unknown) => unknown) => {
				handlers[event] = [...(handlers[event] ?? []), fn];
			},
			events: { on: () => {} },
			sendMessage: (msg: { customType: string; content: string }, options: unknown) => {
				sent.push({ content: msg.content, options });
				branch.push({ type: "custom_message", customType: msg.customType, content: msg.content });
			},
			appendEntry: (customType: string, data: unknown) => branch.push({ type: "custom", customType, data }),
		};
		goalExtension(fakeApi as unknown as ExtensionAPI);

		const model = {
			provider: "anthropic",
			api: "anthropic-messages",
			id: "claude-haiku-5-5",
			reasoning: false,
			contextWindow: 200_000,
			maxTokens: 4096,
		};
		const ctx = {
			cwd: ws,
			hasUI: true,
			model,
			modelRegistry: { getAvailable: () => [model] },
			sessionManager: { getBranch: () => branch },
			ui: {
				confirm: async () => true,
				notify: (text: string, level: string) => notes.push({ text, level }),
				setStatus: () => {},
				theme: { fg: (_c: string, t: string) => t },
			},
			isIdle: () => true,
			isProjectTrusted: () => true,
			waitForIdle: async () => {},
		};

		const failCmd = "node -e 'console.error(\"TESTS_FAILED_42\"); process.exit(1)'";
		const escapedFailCmd = failCmd.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
		await goalCmd!.handler(`--verify "${escapedFailCmd}" make tests pass`, ctx);
		assert.equal(isVerifyCommandTrusted(ws, failCmd, verifyTrustStorePath()), true);

		await handlers.agent_start[0]!({}, ctx);
		await handlers.tool_execution_start[0]!({ toolName: "edit" }, ctx);
		await handlers.agent_end[0]!(
			{ messages: [{ role: "assistant", stopReason: "stop", content: [{ type: "text", text: "all done" }] }] },
			ctx,
		);

		assert.equal(llmCalls, 0, "LLM evaluator must NOT be called when verify command fails");
		assert.match(sent.at(-1)!.content, /Verify command failed \(exit 1\): .*TESTS_FAILED_42/);

		// Headless untrusted verify command fails closed
		const headlessCtx = { ...ctx, hasUI: false, ui: { ...ctx.ui, confirm: undefined } };
		await goalCmd!.handler('--verify "echo untrusted_headless" finish', headlessCtx);
		assert.match(notes.at(-1)!.text, /untrusted_verify_command/);
	});
});
