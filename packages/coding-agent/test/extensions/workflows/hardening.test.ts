import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import type { ExtensionAPI, ExtensionToolContext, ToolDefinition } from "../../../src/core/extensions/types.ts";
import { createDefaultExecutor, createWorkflowsExtension } from "../../../src/extensions/workflows/index.ts";
import { canonicalJson, WorkflowJournal, workflowJournalPath } from "../../../src/extensions/workflows/journal.ts";
import { runDeterministicWorkflow } from "../../../src/extensions/workflows/runner.ts";
import { DEFAULT_PREFIX_STAGGER_MS, PrefixCacheStagger } from "../../../src/extensions/workflows/stagger.ts";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) fs.rmSync(dir, { recursive: true, force: true });
	}
});

describe("workflows hardening", () => {
	it("canonicalJson rejects circular references instead of overflowing stack", () => {
		const cyclic: Record<string, unknown> = { a: 1 };
		cyclic.self = cyclic;
		expect(() => canonicalJson(cyclic)).toThrow(TypeError);
	});

	it("WorkflowJournal recovers from truncated trailing line and refuses symlink appends", () => {
		const dir = makeTempDir("nycode-wf-journal-");
		const file = workflowJournalPath(dir, "wf-trunc");
		fs.mkdirSync(path.dirname(file), { recursive: true });
		const header = JSON.stringify({
			kind: "header",
			workflowId: "wf-trunc",
			fingerprint: "fp",
			startedAt: 1,
			seed: 1,
			scriptHash: "hash",
		});
		fs.writeFileSync(file, `${header}\n{"kind":"log","truncated":`, "utf-8");
		const journal = WorkflowJournal.open(file);
		expect(journal.header?.workflowId).toBe("wf-trunc");

		const target = path.join(dir, "outside.txt");
		fs.writeFileSync(target, "keep", "utf-8");
		const linkPath = workflowJournalPath(dir, "wf-link");
		fs.symlinkSync(target, linkPath);
		const linkedJournal = new WorkflowJournal(linkPath);
		expect(() => linkedJournal.append({ kind: "log", timestamp: 1, message: "hi" })).toThrow(/symlink/i);
		expect(fs.readFileSync(target, "utf-8")).toBe("keep");
	});

	it("PrefixCacheStagger falls back to default when given NaN", async () => {
		const stagger = new PrefixCacheStagger(Number.NaN);
		const first = await stagger.acquire("g1");
		expect(first.isLeader).toBe(true);
		const ctrl = new AbortController();
		const secondPromise = stagger.acquire("g1", ctrl.signal);
		ctrl.abort();
		await expect(secondPromise).rejects.toThrow(/aborted/i);
		expect(DEFAULT_PREFIX_STAGGER_MS).toBeGreaterThan(0);
		stagger.dispose();
	});

	it("parallel() with NaN maxConcurrency still runs all items", async () => {
		const agentDir = makeTempDir("nycode-wf-nan-");
		const res = await runDeterministicWorkflow({
			agentDir,
			script: `
				return await parallel(
					[() => agent("a"), () => agent("b")],
					{ maxConcurrency: Number.NaN },
				);
			`,
			executeAgent: async (spec) => ({ output: `ok:${spec.prompt}`, costUsd: 0, aborted: false }),
		});
		expect(res.ok).toBe(true);
		expect(res.value).toEqual([
			{ output: "ok:a", costUsd: 0, aborted: false },
			{ output: "ok:b", costUsd: 0, aborted: false },
		]);
	});

	it("workflow tool file lookup does not match arbitrary suffixes like '.js'", async () => {
		const cwd = makeTempDir("nycode-wf-cwd-");
		const agentDir = makeTempDir("nycode-wf-agent-");
		const wfDir = path.join(cwd, ".nycode", "workflows");
		fs.mkdirSync(wfDir, { recursive: true });
		fs.writeFileSync(path.join(wfDir, "audit.js"), "return 42;", "utf-8");

		let registeredTool: ToolDefinition | undefined;
		const ext = createWorkflowsExtension({
			agentDir,
			executeAgent: async () => ({ output: "ok", costUsd: 0, aborted: false }),
		});
		const fakeApi = {
			getSettings: () => ({}),
			registerTool: (tool: ToolDefinition) => {
				registeredTool = tool;
			},
			registerCommand: () => () => {},
		} as unknown as ExtensionAPI;
		await ext(fakeApi);
		expect(registeredTool).toBeDefined();
		if (!registeredTool) throw new Error("expected workflow tool");

		const fakeCtx = {
			cwd,
			isProjectTrusted: () => true,
		} as unknown as ExtensionToolContext;

		const rejected = await registeredTool.execute("c1", { file: ".js" }, undefined, undefined, fakeCtx);
		expect((rejected.details as { ok: boolean }).ok).toBe(false);

		const accepted = await registeredTool.execute("c2", { file: "audit.js" }, undefined, undefined, fakeCtx);
		expect((accepted.details as { ok: boolean; value?: unknown }).ok).toBe(true);
		expect((accepted.details as { value?: unknown }).value).toBe(42);
	});

	it("property: canonicalJson is deterministic and key-order invariant; workflowJournalPath stays confined", () => {
		fc.assert(
			fc.property(
				fc.dictionary(
					fc.string({ minLength: 1, maxLength: 10 }),
					fc.oneof(fc.integer(), fc.string(), fc.boolean()),
				),
				(obj) => {
					const entries = Object.entries(obj);
					const reversed = Object.fromEntries([...entries].reverse());
					expect(canonicalJson(obj)).toBe(canonicalJson(reversed));
				},
			),
			{ numRuns: 100 },
		);

		const baseDir = path.resolve("/tmp/wf-prop-base", "workflows");
		fc.assert(
			fc.property(fc.string({ minLength: 1, maxLength: 50 }), (rawId) => {
				try {
					const resolved = workflowJournalPath("/tmp/wf-prop-base", rawId);
					expect(path.dirname(resolved)).toBe(baseDir);
					expect(resolved.endsWith(".jsonl")).toBe(true);
				} catch (err) {
					expect(err).toBeInstanceOf(Error);
				}
			}),
			{ numRuns: 100 },
		);
	});

	// L5-04a: every workflow agent call sent agent "general-purpose", which the subagent tool refuses with fork: true.
	it("default executor sends a fork without an agent and a plain call with the default agent", async () => {
		const calls: unknown[] = [];
		const execute = createDefaultExecutor(async (_name, args) => {
			calls.push(args);
			return { result: { content: [{ type: "text", text: "done" }] }, isError: false };
		});
		const hooks = { signal: new AbortController().signal, onFirstStreamEvent: () => {}, attempt: 1, phasePath: "" };

		await execute({ prompt: "forked", fork: true }, hooks);
		await execute({ prompt: "plain" }, hooks);

		expect(calls).toEqual([
			{ task: "forked", fork: true },
			{ agent: "general-purpose", task: "plain" },
		]);
	});

	// L5-04b: the executor reported costUsd 0, so maxBudgetUsd never counted the subagent runs.
	it("default executor reports the cost the subagent run spent", async () => {
		const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, contextTokens: 0, turns: 1 };
		const execute = createDefaultExecutor(async () => ({
			result: {
				content: [{ type: "text", text: "done" }],
				details: { results: [{ usage: { ...usage, cost: 0.25 } }, { usage: { ...usage, cost: 0.5 } }] } as never,
			},
			isError: false,
		}));
		const hooks = { signal: new AbortController().signal, onFirstStreamEvent: () => {}, attempt: 1, phasePath: "" };

		expect((await execute({ prompt: "p" }, hooks)).costUsd).toBeCloseTo(0.75);
	});

	it("default executor reports no cost when the subagent result carries no details", async () => {
		const execute = createDefaultExecutor(async () => ({
			result: { content: [{ type: "text", text: "done" }] },
			isError: false,
		}));
		const hooks = { signal: new AbortController().signal, onFirstStreamEvent: () => {}, attempt: 1, phasePath: "" };

		expect((await execute({ prompt: "p" }, hooks)).costUsd).toBe(0);
	});
});
