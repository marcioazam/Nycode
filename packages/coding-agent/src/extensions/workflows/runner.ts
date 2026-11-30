/**
 * Deterministic Dynamic Workflow runner over `@nycode/codemode`'s QuickJS-WASM
 * `CodemodeSandbox.start(..., { forbidNondeterministicGlobals: true })`.
 *
 * Exposes `agent()`, `parallel()`, `pipeline()`, `phase()`, `log()`, and `args`
 * to workflow scripts with JSONL replay, prompt-cache stagger, hard limits
 * (`maxAgents`, `maxConcurrency`, `maxBudgetUsd`), stuck-agent retries, and
 * 429 rate-limit pause/resume.
 */

import * as crypto from "node:crypto";
import { type CodemodeHostCall, type CodemodeOutcome, CodemodeSandbox } from "@nycode/codemode";
import { getAgentDir } from "../../config.ts";
import { canonicalJson, sha256Hex, WorkflowJournal, workflowJournalPath } from "./journal.ts";
import { PrefixCacheStagger, resolvePrefixStaggerMs } from "./stagger.ts";

export const DEFAULT_MAX_AGENTS = 64;
export const HARD_MAX_AGENTS = 1_000;
export const DEFAULT_MAX_CONCURRENCY = 8;
export const HARD_MAX_CONCURRENCY = 256;
export const DEFAULT_MAX_BUDGET_USD = 10;
export const DEFAULT_STUCK_RETRIES = 3;
export const HARD_MAX_STUCK_RETRIES = 5;

export interface WorkflowAgentSpec {
	prompt: string;
	agent?: string;
	model?: string;
	fork?: boolean;
	maxTurns?: number;
	timeoutMs?: number;
}

export interface WorkflowAgentResult {
	output: string;
	costUsd: number;
	aborted: boolean;
}

export type WorkflowExecutorErrorKind = "stuck" | "rate_limit" | "fatal";

export class WorkflowExecutorError extends Error {
	readonly kind: WorkflowExecutorErrorKind;
	readonly retryAfterMs: number | undefined;

	constructor(kind: WorkflowExecutorErrorKind, message: string, retryAfterMs?: number) {
		super(message);
		this.name = "WorkflowExecutorError";
		this.kind = kind;
		this.retryAfterMs = retryAfterMs;
	}
}

export type WorkflowAgentExecutor = (
	spec: WorkflowAgentSpec,
	hooks: {
		signal: AbortSignal;
		onFirstStreamEvent: () => void;
		attempt: number;
		phasePath: string;
	},
) => Promise<WorkflowAgentResult>;

export interface RunWorkflowOptions {
	workflowId?: string;
	script: string;
	args?: Record<string, unknown>;
	agentDir?: string;
	startedAt?: number;
	seed?: number;
	maxAgents?: number;
	maxConcurrency?: number;
	maxBudgetUsd?: number;
	prefixStaggerMs?: number;
	maxStuckRetries?: number;
	maxRateLimitRetries?: number;
	timeoutMs?: number;
	signal?: AbortSignal;
	executeAgent: WorkflowAgentExecutor;
	/** Injectable wait hook for 429 rate-limit pauses (defaults to abortable setTimeout). */
	waitForRateLimitReset?: (delayMs: number, signal: AbortSignal) => Promise<void>;
	onLog?: (message: string) => void;
}

export interface WorkflowRunResult {
	ok: boolean;
	workflowId: string;
	journalPath: string;
	value?: unknown;
	error?: { name?: string; message: string };
	totalCostUsd: number;
	agentsExecuted: number;
	agentsReplayed: number;
	rateLimitPauses: number;
	stuckRetries: number;
	logs: string[];
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
	if (value === undefined || !Number.isFinite(value)) return fallback;
	return Math.max(min, Math.min(Math.floor(value), max));
}

function resolveMaxConcurrency(override?: number, env: NodeJS.ProcessEnv = process.env): number {
	if (override !== undefined) return clampInt(override, DEFAULT_MAX_CONCURRENCY, 1, HARD_MAX_CONCURRENCY);
	const raw = env.NYCODE_WORKFLOW_MAX_CONCURRENT_AGENTS ?? env.CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS;
	if (raw !== undefined && raw.trim().length > 0) {
		const parsed = Number.parseInt(raw.trim(), 10);
		if (Number.isFinite(parsed)) return clampInt(parsed, DEFAULT_MAX_CONCURRENCY, 1, HARD_MAX_CONCURRENCY);
	}
	return DEFAULT_MAX_CONCURRENCY;
}

async function defaultAbortableWait(delayMs: number, signal: AbortSignal): Promise<void> {
	if (delayMs <= 0) return;
	if (signal.aborted) throw new Error("Workflow aborted during rate-limit pause");
	await new Promise<void>((resolve, reject) => {
		const timer = setTimeout(() => {
			signal.removeEventListener("abort", onAbort);
			resolve();
		}, delayMs);
		const onAbort = () => {
			clearTimeout(timer);
			reject(new Error("Workflow aborted during rate-limit pause"));
		};
		signal.addEventListener("abort", onAbort, { once: true });
	});
}

class Semaphore {
	private readonly limit: number;
	private active = 0;
	private readonly waiters: Array<() => void> = [];

	constructor(limit: number) {
		this.limit = Math.max(1, limit);
	}

	async acquire(): Promise<() => void> {
		if (this.active >= this.limit) {
			await new Promise<void>((resolve) => this.waiters.push(resolve));
		}
		this.active++;
		let released = false;
		return () => {
			if (released) return;
			released = true;
			this.active--;
			const next = this.waiters.shift();
			if (next) next();
		};
	}
}

function buildWorkflowWrapperScript(userCode: string, defaultConcurrency: number): string {
	return `
const args = Object.freeze(load("__workflow_args") ?? {});
const __phases = [];
let __batchSeq = 0;
let __activeBatch = null;

function log(message) {
	return __wf_log(String(message));
}

async function phase(name, fn) {
	__phases.push(String(name));
	try {
		return await fn();
	} finally {
		__phases.pop();
	}
}

function agent(spec) {
	const normalized = typeof spec === "string" ? { prompt: spec } : spec;
	return __wf_agent({
		spec: normalized,
		phasePath: __phases.join("/"),
		batchId: __activeBatch,
	});
}

async function parallel(items, options) {
	const list = Array.from(items);
	if (list.length === 0) return [];
	const batchId = "b" + String(++__batchSeq);
	const requested = options && typeof options.maxConcurrency === "number" ? Math.floor(options.maxConcurrency) : ${defaultConcurrency};
	const concurrency = Math.max(1, Math.min(requested, ${defaultConcurrency}));
	const results = new Array(list.length);
	let cursor = 0;
	const worker = async () => {
		while (cursor < list.length) {
			const idx = cursor++;
			const prevBatch = __activeBatch;
			__activeBatch = batchId;
			let promise;
			try {
				promise = list[idx]();
			} finally {
				__activeBatch = prevBatch;
			}
			results[idx] = await promise;
		}
	};
	const workers = [];
	const count = Math.min(concurrency, list.length);
	for (let i = 0; i < count; i++) workers.push(worker());
	await Promise.all(workers);
	return results;
}

async function pipeline(initial, steps) {
	let current = initial;
	for (const step of steps) {
		current = await step(current);
	}
	return current;
}

${userCode}
`;
}

export async function runDeterministicWorkflow(options: RunWorkflowOptions): Promise<WorkflowRunResult> {
	const agentDir = options.agentDir ?? getAgentDir();
	const workflowId = options.workflowId ?? `wf-${crypto.randomUUID().slice(0, 12)}`;
	const journalFile = workflowJournalPath(agentDir, workflowId);
	const journal = WorkflowJournal.open(journalFile);

	const maxAgents = clampInt(options.maxAgents, DEFAULT_MAX_AGENTS, 1, HARD_MAX_AGENTS);
	const maxConcurrency = resolveMaxConcurrency(options.maxConcurrency);
	const maxBudgetUsd =
		options.maxBudgetUsd !== undefined && Number.isFinite(options.maxBudgetUsd) && options.maxBudgetUsd > 0
			? options.maxBudgetUsd
			: DEFAULT_MAX_BUDGET_USD;
	const maxStuckRetries = clampInt(options.maxStuckRetries, DEFAULT_STUCK_RETRIES, 0, HARD_MAX_STUCK_RETRIES);
	const maxRateLimitRetries = clampInt(options.maxRateLimitRetries, 3, 0, 10);
	const staggerMs = resolvePrefixStaggerMs(options.prefixStaggerMs);

	const startedAt = journal.header?.startedAt ?? options.startedAt ?? Date.now();
	const seed = journal.header?.seed ?? options.seed ?? 1;
	const scriptHash = sha256Hex(options.script);

	const wrappedCode = buildWorkflowWrapperScript(options.script, maxConcurrency);
	const sandbox = new CodemodeSandbox({ memoryLimitBytes: 256 * 1024 * 1024 });
	const stagger = new PrefixCacheStagger(staggerMs);
	const semaphore = new Semaphore(maxConcurrency);
	const runAbort = new AbortController();
	const waitRateLimit = options.waitForRateLimitReset ?? defaultAbortableWait;

	if (options.signal) {
		if (options.signal.aborted) runAbort.abort(options.signal.reason);
		else options.signal.addEventListener("abort", () => runAbort.abort(options.signal?.reason), { once: true });
	}

	let nextSeq = journal.highestSeq;
	let totalCostUsd = journal.totalRecordedCostUsd;
	let agentsExecuted = 0;
	let agentsReplayed = 0;
	let totalAgentsStarted = journal.totalRecordedAgentCalls;
	let rateLimitPauses = 0;
	let stuckRetries = 0;
	const logs: string[] = [...journal.logs];
	let rateLimitGate: Promise<void> = Promise.resolve();
	let fingerprintMismatchError: Error | undefined;

	const run = sandbox.start(wrappedCode, {
		startedAt,
		seed,
		forbidNondeterministicGlobals: true,
		timeoutMs: options.timeoutMs,
		signal: runAbort.signal,
		store: { __workflow_args: options.args ?? {} },
		globals: [{ name: "__wf_agent" }, { name: "__wf_log" }],
		onStarted(fingerprint) {
			try {
				if (journal.header) {
					journal.verifyHeader(fingerprint, scriptHash);
				} else {
					journal.append({
						kind: "header",
						workflowId,
						fingerprint,
						startedAt,
						seed,
						scriptHash,
					});
				}
				journal.append({ kind: "status", timestamp: Date.now(), state: "running" });
			} catch (err) {
				fingerprintMismatchError = err instanceof Error ? err : new Error(String(err));
				runAbort.abort(fingerprintMismatchError);
			}
		},
		onCall(call: CodemodeHostCall) {
			void handleHostCall(call);
		},
	});

	const executeAgentWithResilience = async (
		spec: WorkflowAgentSpec,
		phasePath: string,
		staggerGroupKey: string | undefined,
	): Promise<WorkflowAgentResult> => {
		let stuckAttempts = 0;
		let rateLimitAttempts = 0;

		while (true) {
			await rateLimitGate;
			if (runAbort.signal.aborted) {
				throw new Error("Workflow aborted");
			}
			const releaseSem = await semaphore.acquire();
			try {
				let notified = false;
				const notifyStream = () => {
					if (notified) return;
					notified = true;
					if (staggerGroupKey) stagger.notifyFirstStreamEvent(staggerGroupKey);
				};
				if (staggerGroupKey) {
					await stagger.acquire(staggerGroupKey, runAbort.signal);
				}
				try {
					const result = await options.executeAgent(spec, {
						signal: runAbort.signal,
						onFirstStreamEvent: notifyStream,
						attempt: stuckAttempts + rateLimitAttempts + 1,
						phasePath,
					});
					notifyStream();
					return result;
				} catch (err) {
					notifyStream();
					if (err instanceof WorkflowExecutorError && err.kind === "stuck" && stuckAttempts < maxStuckRetries) {
						stuckAttempts++;
						stuckRetries++;
						continue;
					}
					if (
						err instanceof WorkflowExecutorError &&
						err.kind === "rate_limit" &&
						rateLimitAttempts < maxRateLimitRetries
					) {
						rateLimitAttempts++;
						rateLimitPauses++;
						const delayMs = err.retryAfterMs ?? 50;
						journal.append({
							kind: "status",
							timestamp: Date.now(),
							state: "paused_429",
							detail: err.message,
						});
						const pausePromise = waitRateLimit(delayMs, runAbort.signal);
						rateLimitGate = pausePromise.catch(() => undefined);
						await pausePromise;
						journal.append({ kind: "status", timestamp: Date.now(), state: "running" });
						continue;
					}
					throw err;
				}
			} finally {
				releaseSem();
			}
		}
	};

	const handleHostCall = async (call: CodemodeHostCall): Promise<void> => {
		const argsHash = sha256Hex(canonicalJson(call.args));
		const cached = journal.lookup(call.id, call.name, argsHash);
		if (cached) {
			if (call.name === "__wf_agent") agentsReplayed++;
			if (!run.finished) {
				run.deliver(cached.seq, cached.now, call.id, cached.outcome);
			}
			return;
		}

		if (call.name === "__wf_log") {
			const message = String(call.args ?? "");
			logs.push(message);
			options.onLog?.(message);
			journal.append({ kind: "log", timestamp: Date.now(), message });
			const seq = ++nextSeq;
			const now = Date.now();
			const outcome: CodemodeOutcome = { ok: true, value: null };
			journal.append({
				kind: "call_result",
				seq,
				callId: call.id,
				phasePath: "",
				name: call.name,
				argsHash,
				now,
				outcome,
				costUsd: 0,
			});
			if (!run.finished) run.deliver(seq, now, call.id, outcome);
			return;
		}

		if (call.name === "__wf_agent") {
			const payload = (call.args ?? {}) as {
				spec?: WorkflowAgentSpec;
				phasePath?: string;
				batchId?: string | null;
			};
			const spec = payload.spec ?? { prompt: "" };
			const phasePath = payload.phasePath ?? "";

			if (totalAgentsStarted >= maxAgents) {
				const seq = ++nextSeq;
				const now = Date.now();
				const outcome: CodemodeOutcome = {
					ok: false,
					message: `Workflow agent limit exceeded (maxAgents=${maxAgents})`,
				};
				if (!run.finished) run.deliver(seq, now, call.id, outcome);
				return;
			}
			if (totalCostUsd >= maxBudgetUsd) {
				const seq = ++nextSeq;
				const now = Date.now();
				const outcome: CodemodeOutcome = {
					ok: false,
					message: `Workflow budget exceeded ($${totalCostUsd.toFixed(4)} >= $${maxBudgetUsd.toFixed(2)})`,
				};
				if (!run.finished) run.deliver(seq, now, call.id, outcome);
				return;
			}

			totalAgentsStarted++;
			const staggerGroupKey = payload.batchId
				? `${payload.batchId}:${spec.model ?? "default"}:${spec.agent ?? "default"}:${spec.fork ? "fork" : "fresh"}`
				: undefined;

			let outcome: CodemodeOutcome;
			let costUsd = 0;
			try {
				const res = await executeAgentWithResilience(spec, phasePath, staggerGroupKey);
				agentsExecuted++;
				costUsd = Number.isFinite(res.costUsd) && res.costUsd > 0 ? res.costUsd : 0;
				totalCostUsd += costUsd;
				outcome = { ok: true, value: res };
			} catch (err) {
				outcome = { ok: false, message: err instanceof Error ? err.message : String(err) };
			}

			const seq = ++nextSeq;
			const now = Date.now();
			// Only journal settled results (not aborts mid-crash, so resume replays cleanly).
			if (!runAbort.signal.aborted) {
				journal.append({
					kind: "call_result",
					seq,
					callId: call.id,
					phasePath,
					name: call.name,
					argsHash,
					now,
					outcome,
					costUsd,
				});
			}
			if (!run.finished) {
				run.deliver(seq, now, call.id, outcome);
			}
		}
	};

	try {
		const finalResult = await run.result;
		if (fingerprintMismatchError) {
			journal.append({
				kind: "status",
				timestamp: Date.now(),
				state: "failed",
				detail: fingerprintMismatchError.message,
			});
			return {
				ok: false,
				workflowId,
				journalPath: journalFile,
				error: { name: fingerprintMismatchError.name, message: fingerprintMismatchError.message },
				totalCostUsd,
				agentsExecuted,
				agentsReplayed,
				rateLimitPauses,
				stuckRetries,
				logs,
			};
		}
		if (finalResult.ok) {
			journal.append({ kind: "status", timestamp: Date.now(), state: "completed" });
			return {
				ok: true,
				workflowId,
				journalPath: journalFile,
				value: finalResult.value,
				totalCostUsd,
				agentsExecuted,
				agentsReplayed,
				rateLimitPauses,
				stuckRetries,
				logs,
			};
		}
		journal.append({
			kind: "status",
			timestamp: Date.now(),
			state: finalResult.error.kind === "aborted" ? "aborted" : "failed",
			detail: finalResult.error.message,
		});
		return {
			ok: false,
			workflowId,
			journalPath: journalFile,
			error: { name: finalResult.error.name, message: finalResult.error.message },
			totalCostUsd,
			agentsExecuted,
			agentsReplayed,
			rateLimitPauses,
			stuckRetries,
			logs,
		};
	} finally {
		stagger.dispose();
		await sandbox.close();
	}
}
