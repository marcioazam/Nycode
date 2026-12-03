import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type AssistantMessageEvent,
	createAssistantMessageEventStream,
	type Message,
	type ProviderResponse,
	type SimpleStreamOptions,
} from "@nycode/ai";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OTHER_ACCOUNT } from "../../src/extensions/accounts/alias.ts";
import {
	POOL_ACCOUNT,
	type PoolAssistantMessage,
	type PoolRegistry,
	poolProvider,
} from "../../src/extensions/accounts/pool.ts";
import { readState } from "../../src/extensions/accounts/state.ts";
import {
	authStatusFromSets,
	makeAssistantMessage,
	makeAuthContext,
	makeBaseProvider,
	makeModel,
	makeTranscriptContext,
	makeVirtualModel,
} from "./fakes.ts";

const T = Date.UTC(2026, 11, 2, 12, 0, 0);

type ScriptMode =
	| "ok"
	| "ok-200"
	| "200-then-429"
	| "429"
	| "429-300"
	| "401"
	| "oauth-refresh"
	| "oauth-invalid-grant"
	| "invalid-grant"
	| "529"
	| "aborted"
	| "late";

type RecordedCall = {
	id: string;
	context: Array<string | undefined>;
	options: SimpleStreamOptions | undefined;
};

describe("accounts/pool", () => {
	let dir: string;
	let poolState: string;
	let clockNow: number;
	let members: string[];
	let calls: RecordedCall[];
	let script: Record<string, ScriptMode>;
	let ready: Set<string>;
	let runtimeOnly: Set<string>;
	let envOnly: Set<string>;
	let poolRegistry: PoolRegistry;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-accounts-pool-"));
		poolState = join(dir, "pool-state.json");
		clockNow = T;
		members = ["anthropic", "anthropic2", "anthropic3"];
		calls = [];
		script = {};
		ready = new Set(["anthropic", "anthropic2", "anthropic3"]);
		runtimeOnly = new Set();
		envOnly = new Set();

		const dispatch = (
			model: Parameters<PoolRegistry["streamSimple"]>[0],
			context: Parameters<PoolRegistry["streamSimple"]>[1],
			options?: SimpleStreamOptions,
		) => {
			const id = model.provider;
			calls.push({
				id,
				context: context.messages.map((m) => (m.role === "assistant" ? m.provider : undefined)),
				options,
			});
			const stream = createAssistantMessageEventStream();
			const msg = (extra: Partial<PoolAssistantMessage> = {}) => makeAssistantMessage(id, model.id, extra);
			queueMicrotask(async () => {
				const mode: ScriptMode = script[id] ?? "ok";
				stream.push({ type: "start", partial: msg() });
				if (mode === "429" || mode === "429-300" || mode === "401") {
					const status = mode === "401" ? 401 : 429;
					const retryAfter = mode === "429-300" ? "300" : "120";
					await options?.onResponse?.({ status, headers: { "retry-after": retryAfter } }, model);
					const text =
						status === 429
							? "429 This request would exceed your account's rate limit"
							: `No API key found for ${id}.`;
					stream.push({ type: "error", reason: "error", error: msg({ stopReason: "error", errorMessage: text }) });
				} else if (mode === "200-then-429") {
					await options?.onResponse?.({ status: 200, headers: { "x-account": id } }, model);
					stream.push({
						type: "error",
						reason: "error",
						error: msg({ stopReason: "error", errorMessage: "429 rate limit before content" }),
					});
				} else if (mode === "oauth-refresh" || mode === "oauth-invalid-grant" || mode === "invalid-grant") {
					const text =
						mode === "oauth-refresh"
							? `OAuth refresh failed for ${id}`
							: mode === "oauth-invalid-grant"
								? `OAuth refresh previously failed with terminal invalid_grant for ${id}`
								: "token rejected: invalid_grant";
					stream.push({ type: "error", reason: "error", error: msg({ stopReason: "error", errorMessage: text }) });
				} else if (mode === "529") {
					await options?.onResponse?.({ status: 529, headers: {} }, model);
					stream.push({
						type: "error",
						reason: "error",
						error: msg({ stopReason: "error", errorMessage: "529 Overloaded" }),
					});
				} else if (mode === "aborted") {
					stream.push({
						type: "error",
						reason: "aborted",
						error: msg({ stopReason: "aborted", errorMessage: "429 aborted" }),
					});
				} else if (mode === "late") {
					stream.push({ type: "text_delta", contentIndex: 0, delta: "x", partial: msg() });
					stream.push({
						type: "error",
						reason: "error",
						error: msg({ stopReason: "error", errorMessage: "429 rate limit" }),
					});
				} else {
					if (mode === "ok-200") {
						await options?.onResponse?.({ status: 200, headers: { "x-account": id } }, model);
					}
					stream.push({ type: "text_delta", contentIndex: 0, delta: "ok", partial: msg() });
					stream.push({ type: "done", reason: "stop", message: msg({ stopReason: "stop" }) });
				}
			});
			return stream;
		};

		poolRegistry = {
			getProviderAuthStatus: authStatusFromSets(ready, { runtime: runtimeOnly, envOnly }),
			streamSimple: dispatch,
			stream: dispatch as unknown as PoolRegistry["stream"],
		};
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	function createPool(baseId = "anthropic", baseName = "Anthropic") {
		const amodels = [makeModel(baseId, "m1"), makeVirtualModel(baseId, "v")];
		const { provider: abase } = makeBaseProvider({ id: baseId, name: baseName, models: amodels });
		return {
			abase,
			pool: poolProvider(abase, () => abase, {
				members: () => members,
				registry: () => poolRegistry,
				statePath: poolState,
				now: () => clockNow,
			}),
		};
	}

	async function ask(pool: ReturnType<typeof poolProvider>, session: string, messages: Message[] = []) {
		calls.length = 0;
		const responses: ProviderResponse[] = [];
		const stream = pool.streamSimple(makeModel(pool.id, "m1"), makeTranscriptContext(messages), {
			apiKey: "multi-accounts-pool",
			sessionId: session,
			onResponse: (r) => {
				responses.push(r);
			},
		});
		const events: AssistantMessageEvent[] = [];
		for await (const e of stream) events.push(e);
		const final = (await stream.result()) as PoolAssistantMessage;
		return { events, final, via: calls.map((c) => c.id), responses };
	}

	it("exposes pool metadata, non-virtual models, and placeholder auth", async () => {
		const { pool } = createPool();
		expect(pool.id).toBe("anthropic-pool");
		expect(pool.name).toBe("Anthropic pool");

		const models = pool.getModels();
		expect(models).toHaveLength(1);
		expect(models[0]?.id).toBe("m1");
		expect(models[0]?.provider).toBe("anthropic-pool");

		expect(
			await pool.auth.apiKey!.resolve({
				ctx: makeAuthContext(),
				credential: undefined,
				signal: new AbortController().signal,
			}),
		).toEqual({
			auth: { apiKey: "multi-accounts-pool" },
			source: "multi-accounts pool",
		});
	});

	it("fails over on pre-content 429, cools down, pins session, replays per-account history, and handles late/abort/401/all-cooling errors (AC4, AC5, AC9)", async () => {
		const { pool } = createPool();

		// AC4 + AC8: 429 before content -> failover to anthropic2, cooldown recorded, session pinned, 429 NOT forwarded
		script.anthropic = "429";
		let r = await ask(pool, "s1");
		expect(r.via).toEqual(["anthropic", "anthropic2"]);
		expect(r.events.map((e) => e.type)).toEqual(["start", "text_delta", "done"]);
		expect(r.final.provider).toBe("anthropic-pool");
		expect(r.final[POOL_ACCOUNT]).toBe("anthropic2");
		expect(
			r.events.every((e) => {
				const msg = e.type === "done" ? e.message : e.type === "error" ? e.error : e.partial;
				return msg.provider === "anthropic-pool";
			}),
		).toBe(true);
		expect(r.responses).toEqual([]); // AC8: failover 429 deferred and dropped
		expect(calls[0]?.options?.apiKey).toBeUndefined();
		expect(readState(poolState, T).cooldowns.anthropic).toBe(T + 120_000);
		expect(readState(poolState, T).sticky["anthropic-pool:s1"]).toEqual({ id: "anthropic2", at: T });

		// Sticky pin & AC9: next turn stays on anthropic2 even after anthropic's cooldown expires; history is per account
		script.anthropic = "ok";
		clockNow = T + 200_000;
		const history2: Message[] = [
			makeAssistantMessage("anthropic-pool", "m1", { [POOL_ACCOUNT]: "anthropic2" }),
			makeAssistantMessage("anthropic-pool", "m1", { [POOL_ACCOUNT]: "anthropic" }),
			makeAssistantMessage("openai", "m1"),
		];
		r = await ask(pool, "s1", history2);
		expect(r.via).toEqual(["anthropic2"]);
		expect(calls[0]?.context).toEqual(["anthropic2", `anthropic${OTHER_ACCOUNT}`, "openai"]);
		expect(history2[0]?.role === "assistant" ? history2[0].provider : undefined).toBe("anthropic-pool");

		// Another session uses pool order
		r = await ask(pool, "s2");
		expect(r.via).toEqual(["anthropic"]);

		// AC5: error after first content event is passed on without switching
		script.anthropic2 = "late";
		r = await ask(pool, "s1");
		expect(r.via).toEqual(["anthropic2"]);
		expect(r.events.map((e) => e.type)).toEqual(["start", "text_delta", "error"]);
		expect(r.final.errorMessage).toBe("429 rate limit");

		// Aborts are not account failures
		script.anthropic2 = "aborted";
		r = await ask(pool, "s1");
		expect(r.via).toEqual(["anthropic2"]);
		expect(r.final.stopReason).toBe("aborted");

		// Credential rejected (401): switch and skip unconfigured accounts
		script.anthropic2 = "401";
		ready.delete("anthropic3");
		r = await ask(pool, "s1");
		expect(r.via).toEqual(["anthropic2", "anthropic"]);
		expect(r.final[POOL_ACCOUNT]).toBe("anthropic");

		// All accounts cooling: soonest-freeing account tried once with informative error
		script.anthropic = "429";
		r = await ask(pool, "s3");
		expect(r.via).toEqual(["anthropic"]); // anthropic2 already cooling (401), anthropic was free
		r = await ask(pool, "s3");
		expect(r.via).toHaveLength(1);
		expect(r.final.errorMessage).toMatch(
			/^multi-accounts: anthropic-pool: todas as contas em cooldown \(a próxima libera às \d\d:\d\d\)\. 429/,
		);
		expect(r.final.provider).toBe("anthropic-pool");

		// All accounts fail on fresh turn
		clockNow = T + 10 * 3_600_000;
		script.anthropic2 = "429";
		ready.add("anthropic3");
		script.anthropic3 = "429";
		r = await ask(pool, "s4");
		expect(r.via).toEqual(["anthropic", "anthropic2", "anthropic3"]);
		expect(r.final.errorMessage).toMatch(/todas as contas do pool falharam/);

		// Success clears an existing cooldown
		ready.clear();
		ready.add("anthropic3");
		members = ["anthropic3"];
		script.anthropic3 = "ok";
		expect(readState(poolState, clockNow).cooldowns.anthropic3).toBeDefined();
		r = await ask(pool, "s6");
		expect(r.final.stopReason).toBe("stop");
		expect(readState(poolState, clockNow).cooldowns.anthropic3).toBeUndefined();
	});

	it("cools down and fails over on OAuth refresh and invalid_grant errors", async () => {
		const { pool } = createPool();
		script.anthropic = "oauth-refresh";
		script.anthropic2 = "oauth-invalid-grant";
		script.anthropic3 = "ok";

		const r1 = await ask(pool, "oauth-s1");
		expect(r1.via).toEqual(["anthropic", "anthropic2", "anthropic3"]);
		expect(r1.final.stopReason).toBe("stop");
		expect(r1.final[POOL_ACCOUNT]).toBe("anthropic3");
		expect(readState(poolState, clockNow).cooldowns.anthropic).toBeDefined();
		expect(readState(poolState, clockNow).cooldowns.anthropic2).toBeDefined();

		clockNow = T + 60 * 60_000;
		script.anthropic = "ok";
		script.anthropic3 = "invalid-grant";
		const r2 = await ask(pool, "oauth-s1");
		expect(r2.via).toEqual(["anthropic3", "anthropic"]);
		expect(r2.final.stopReason).toBe("stop");
		expect(readState(poolState, clockNow).cooldowns.anthropic3).toBeDefined();
	});

	it("holds any onResponse until commit, end, or final failure and drops failover responses (AC8)", async () => {
		const { pool } = createPool();

		// 1. Account A gets 429 and fails over to B (no onResponse on B): session onResponse NEVER sees 429
		members = ["anthropic", "anthropic2"];
		script.anthropic = "429";
		script.anthropic2 = "ok";
		let r = await ask(pool, "ac8-1");
		expect(r.via).toEqual(["anthropic", "anthropic2"]);
		expect(r.responses).toEqual([]);

		// 2. Account A gets 429 and fails over to B (status 200): session onResponse sees only 200, never 429
		clockNow = T + 300_000;
		script.anthropic = "429";
		script.anthropic2 = "ok-200";
		r = await ask(pool, "ac8-2");
		expect(r.via).toEqual(["anthropic", "anthropic2"]);
		expect(r.responses).toEqual([{ status: 200, headers: { "x-account": "anthropic2" } }]);

		// 3. Final attempt fails with 429: session onResponse IS called once with that final 429 (not earlier ones)
		clockNow = T + 600_000;
		script.anthropic = "429";
		script.anthropic2 = "429-300";
		r = await ask(pool, "ac8-3");
		expect(r.via).toEqual(["anthropic", "anthropic2"]);
		expect(r.responses).toEqual([{ status: 429, headers: { "retry-after": "300" } }]);

		// 4. Status <400 is held until commit (first content event), forwarded once before consumer sees content
		clockNow = T + 900_000;
		members = ["anthropic"];
		const timeline: string[] = [];
		const manualRegistry: PoolRegistry = {
			getProviderAuthStatus: authStatusFromSets(ready),
			streamSimple: (model, _context, options) => {
				const s = createAssistantMessageEventStream();
				const msg = makeAssistantMessage(model.provider, model.id);
				queueMicrotask(async () => {
					s.push({ type: "start", partial: msg });
					await options?.onResponse?.({ status: 200, headers: {} }, model);
					timeline.push("after-onResponse");
					s.push({ type: "text_delta", contentIndex: 0, delta: "hi", partial: msg });
					s.push({ type: "done", reason: "stop", message: msg });
				});
				return s;
			},
			stream: () => createAssistantMessageEventStream(),
		};
		const { abase } = createPool();
		const deferredPool = poolProvider(abase, () => abase, {
			members: () => ["anthropic"],
			registry: () => manualRegistry,
			statePath: poolState,
			now: () => clockNow,
		});
		const stream = deferredPool.streamSimple(makeModel("anthropic-pool", "m1"), makeTranscriptContext(), {
			sessionId: "ac8-4",
			onResponse: (resp) => {
				timeline.push(`onResponse:${resp.status}`);
			},
		});
		for await (const e of stream) {
			if (e.type === "text_delta") timeline.push("text_delta");
		}
		expect(timeline).toEqual(["after-onResponse", "onResponse:200", "text_delta"]);

		// 5. Non-switch error (529) flushes pending error response without failing over
		clockNow = T + 1_200_000;
		members = ["anthropic", "anthropic2"];
		script.anthropic = "529";
		script.anthropic2 = "ok";
		r = await ask(pool, "ac8-5");
		expect(r.via).toEqual(["anthropic"]);
		expect(r.responses).toEqual([{ status: 529, headers: {} }]);
	});

	it("drops attempt 1's 200 onResponse on pre-content 429 failover so session sees only attempt 2's response", async () => {
		const { pool } = createPool();
		members = ["anthropic", "anthropic2"];
		script.anthropic = "200-then-429";
		script.anthropic2 = "ok-200";

		const r = await ask(pool, "ac8-200-failover");
		expect(r.via).toEqual(["anthropic", "anthropic2"]);
		expect(r.responses).toEqual([{ status: 200, headers: { "x-account": "anthropic2" } }]);
	});

	it("never uses env-only keys, excludes disabled accounts, and throws synchronously when none eligible (AC6)", async () => {
		const { pool } = createPool();

		// Env-only key only -> synchronous throw, zero requests
		ready.clear();
		envOnly.add("anthropic");
		expect(() =>
			pool.streamSimple(makeModel("anthropic-pool", "m1"), makeTranscriptContext(), { sessionId: "s5" }),
		).toThrow(/anthropic-pool: nenhuma conta ativa do pool tem login salvo.*chaves do ambiente não são usadas/);
		expect(calls).toHaveLength(0);

		// Env-only alongside a failing stored account -> env-only is never tried
		ready.add("anthropic2");
		script.anthropic2 = "429";
		const r = await ask(pool, "s5-mixed");
		expect(r.via).toEqual(["anthropic2"]);

		// Runtime source (--api-key) IS eligible
		ready.clear();
		envOnly.clear();
		runtimeOnly.add("anthropic2");
		clockNow = T + 500_000;
		script.anthropic2 = "ok";
		const rRuntime = await ask(pool, "s5-runtime");
		expect(rRuntime.via).toEqual(["anthropic2"]);

		// No active members (all disabled) -> synchronous throw
		members = [];
		calls.length = 0;
		expect(() =>
			pool.streamSimple(makeModel("anthropic-pool", "m1"), makeTranscriptContext(), { sessionId: "s5-empty" }),
		).toThrow(/nenhuma conta ativa do pool tem login salvo/);
		expect(calls).toHaveLength(0);
	});

	it("scopes sticky pins per pool id and propagates registry() failures synchronously", async () => {
		const { pool: anthropicPool, abase } = createPool("anthropic", "Anthropic");
		members = ["anthropic", "anthropic2"];
		script.anthropic = "429";
		script.anthropic2 = "ok";
		await ask(anthropicPool, "shared-session");
		expect(readState(poolState, T).sticky["anthropic-pool:shared-session"]).toEqual({
			id: "anthropic2",
			at: T,
		});

		// A second pool with the same sessionId uses its own sticky key (`openai-pool:shared-session`)
		const { pool: openaiPool } = createPool("openai", "OpenAI");
		members = ["openai", "openai2"];
		ready.add("openai");
		ready.add("openai2");
		script.openai = "ok";
		const r2 = await ask(openaiPool, "shared-session");
		expect(r2.via).toEqual(["openai"]);
		expect(readState(poolState, T).sticky["openai-pool:shared-session"]).toEqual({
			id: "openai",
			at: T,
		});
		expect(readState(poolState, T).sticky["anthropic-pool:shared-session"]?.id).toBe("anthropic2");

		// pool.stream() also strips placeholder apiKey and tags messages
		const streamOut = openaiPool.stream(makeModel("openai-pool", "m1"), makeTranscriptContext(), {
			apiKey: "multi-accounts-pool",
			sessionId: "stream-session",
		});
		const streamFinal = (await streamOut.result()) as PoolAssistantMessage;
		expect(streamFinal.provider).toBe("openai-pool");
		expect(streamFinal[POOL_ACCOUNT]).toBe("openai");
		expect(calls.at(-1)?.options?.apiKey).toBeUndefined();

		// registry() throwing fails synchronously
		const failing = poolProvider(abase, () => abase, {
			members: () => ["anthropic"],
			registry: () => {
				throw new Error("boom");
			},
			statePath: poolState,
			now: () => clockNow,
		});
		expect(() => failing.streamSimple(makeModel("anthropic-pool", "m1"), makeTranscriptContext(), {})).toThrow(
			/boom/,
		);
	});
});
