import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { normalizeContext, retryAssistantCall } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AntigravityQuotaSnapshot } from "../../../src/extensions/antigravity-acp/acp/policy/usage-quota.ts";
import { AntigravityAcpConnection } from "../../../src/extensions/antigravity-acp/acp/protocol/connection.ts";
import { AcpSessionStore } from "../../../src/extensions/antigravity-acp/acp/setup/session-store.ts";
import { AntigravityRuntime } from "../../../src/extensions/antigravity-acp/runtime/runtime.ts";
import { must } from "../must.ts";
import { drain, fakeAgent, model, roots, runtimes, setup, tools, turn, user } from "./safety-support.ts";

describe("live quota", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("reads quota with a raw /usage prompt on its own short-lived connection", async () => {
		const { runtime, connections, entries } = setup();
		const quota = await runtime.quota(undefined);
		expect(quota.groups.map((group) => group.displayName)).toEqual([
			"Gemini Models",
			"Claude and GPT models",
			"Gemini 4 Argon",
		]);
		expect(
			entries()
				.filter((entry) => entry.method === "session/prompt")
				.map((entry) => entry.prompt),
		).toEqual([[{ type: "text", text: "/usage" }]]);
		await must(connections[0], "connection 0").process.exited;
		expect((await runtime.snapshot()).bindings).toBe(0);
	});

	it("caches a snapshot for 60 seconds and shares one request between concurrent callers", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { runtime, connections } = setup();
		const [first, second] = await Promise.all([runtime.quota(undefined), runtime.quota(undefined)]);
		expect(second).toBe(first);
		expect(await runtime.quota(undefined)).toBe(first);
		expect(connections).toHaveLength(1);

		vi.advanceTimersByTime(61_000);
		await runtime.quota(undefined);
		expect(connections).toHaveLength(2);
	});

	it("drops the cached snapshot on logout", async () => {
		const { root, runtime, connections } = setup();
		vi.stubEnv("GEMINI_HOME", path.join(root, "gemini"));
		try {
			await runtime.quota(undefined);
			await runtime.logout();
			await runtime.quota(undefined);
			expect(connections).toHaveLength(2);
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it("does not populate the cache if logout occurs while a quota read is in flight", async () => {
		const { root, runtime } = setup();
		vi.stubEnv("GEMINI_HOME", path.join(root, "gemini"));
		try {
			let resolveQuota!: (snapshot: AntigravityQuotaSnapshot) => void;
			const pendingSnapshot = new Promise<AntigravityQuotaSnapshot>((resolve) => {
				resolveQuota = resolve;
			});
			vi.spyOn(
				runtime as unknown as { fetchQuota: () => Promise<AntigravityQuotaSnapshot> },
				"fetchQuota",
			).mockReturnValue(pendingSnapshot);
			const quotaPromise = runtime.quota(undefined);
			await runtime.logout();
			resolveQuota({ at: Date.now(), groups: [] });
			await quotaPromise;
			expect((runtime as unknown as { quotaCache: unknown }).quotaCache).toBeUndefined();
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it("does not cache a failed quota read", async () => {
		const { runtime, connections } = setup("usage-unavailable");
		await expect(runtime.quota(undefined)).rejects.toThrow("Unable to retrieve quota status (backend unavailable)");
		await expect(runtime.quota(undefined)).rejects.toThrow("no quota groups");
		expect(connections).toHaveLength(2);
	});

	it("rejects an aborted caller without cancelling the shared request", async () => {
		const { runtime, connections } = setup();
		const controller = new AbortController();
		const aborted = runtime.quota(undefined, controller.signal);
		const shared = runtime.quota(undefined);
		controller.abort();
		await expect(aborted).rejects.toThrow("aborted");
		expect((await shared).groups).toHaveLength(3);
		expect(connections).toHaveLength(1);
	});

	it("rejects a cached quota read after close", async () => {
		const { runtime } = setup();
		vi.spyOn(
			runtime as unknown as { fetchQuota: () => Promise<AntigravityQuotaSnapshot> },
			"fetchQuota",
		).mockResolvedValue({ at: Date.now(), groups: [] });
		await runtime.quota(undefined);
		await runtime.close();
		await expect(runtime.quota(undefined)).rejects.toThrow("closed");
	});

	it("rejects a quota read that would join an in-flight request after close", async () => {
		const { runtime } = setup();
		let resolveQuota!: (snapshot: AntigravityQuotaSnapshot) => void;
		const pending = new Promise<AntigravityQuotaSnapshot>((resolve) => {
			resolveQuota = resolve;
		});
		const fetchQuota = vi
			.spyOn(runtime as unknown as { fetchQuota: () => Promise<AntigravityQuotaSnapshot> }, "fetchQuota")
			.mockReturnValue(pending);
		const first = runtime.quota(undefined);
		await runtime.close();
		await expect(runtime.quota(undefined)).rejects.toThrow("closed");
		resolveQuota({ at: Date.now(), groups: [] });
		await first.catch(() => undefined);
		expect(fetchQuota).toHaveBeenCalledTimes(1);
	});

	it.each([
		"logout",
		"credential change",
	])("starts a fresh quota read on %s while the old one is still in flight", async (change) => {
		const { root, runtime } = setup();
		vi.stubEnv("GEMINI_HOME", path.join(root, "gemini"));
		try {
			let resolveOld!: (snapshot: AntigravityQuotaSnapshot) => void;
			let resolveNew!: (snapshot: AntigravityQuotaSnapshot) => void;
			const oldPromise = new Promise<AntigravityQuotaSnapshot>((resolve) => {
				resolveOld = resolve;
			});
			const newPromise = new Promise<AntigravityQuotaSnapshot>((resolve) => {
				resolveNew = resolve;
			});
			const fetchQuota = vi
				.spyOn(runtime as unknown as { fetchQuota: () => Promise<AntigravityQuotaSnapshot> }, "fetchQuota")
				.mockReturnValueOnce(oldPromise)
				.mockReturnValueOnce(newPromise);

			const old = runtime.quota(undefined);
			if (change === "logout") await runtime.logout();
			const nextKey = change === "credential change" ? "new-key" : undefined;
			const fresh = runtime.quota(nextKey);
			resolveOld({ at: 1, groups: [] });
			await old;
			const third = runtime.quota(nextKey);
			resolveNew({ at: 2, groups: [{ displayName: "fresh", buckets: [] }] });

			expect((await fresh).at).toBe(2);
			expect((await third).at).toBe(2);
			expect(fetchQuota).toHaveBeenCalledTimes(2);
			expect(
				(runtime as unknown as { quotaCache?: { snapshot: AntigravityQuotaSnapshot } }).quotaCache?.snapshot.at,
			).toBe(2);
		} finally {
			vi.unstubAllEnvs();
		}
	});
});

describe("throwaway conversations", () => {
	const userSid = "0f8fad5b-d9cb-469f-a165-70867728950e";
	function conversationsIn(root: string, sids: "uuid" | "plain" = "uuid") {
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", root);
		const acp = path.join(root, "antigravity-acp-provider", "gemini", "antigravity-acp");
		const conversations = path.join(acp, "conversations");
		fs.mkdirSync(conversations, { recursive: true });
		for (const suffix of [".db", ".db-shm", ".db-wal", ".meta"])
			fs.writeFileSync(path.join(conversations, userSid + suffix), "user");
		fs.writeFileSync(path.join(acp, "acp_token.json"), "{}");
		vi.stubEnv("FAKE_AGENT_CONVERSATIONS", sids);
		return {
			files: () => fs.readdirSync(conversations).sort(),
			token: () => fs.existsSync(path.join(acp, "acp_token.json")),
		};
	}
	const userFiles = [".db", ".db-shm", ".db-wal", ".meta"].map((suffix) => userSid + suffix).sort();
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("removes the conversation a quota read creates and nothing else", async () => {
		const { root, runtime, connections } = setup();
		const store = conversationsIn(root);
		expect((await runtime.quota(undefined)).groups).toHaveLength(3);
		await must(connections[0], "connection 0").process.exited;
		expect(store.files()).toEqual(userFiles);
		expect(store.token()).toBe(true);
	});

	it("keeps the conversation of a user turn", async () => {
		const { root, runtime, connections } = setup();
		const store = conversationsIn(root);
		expect((await turn(runtime, [user("hello")])).stopReason).toBe("stop");
		const afterTurn = store.files();
		expect(afterTurn).toHaveLength(8);
		await runtime.quota(undefined);
		await must(connections.at(-1), "last connection").process.exited;
		expect(store.files()).toEqual(afterTurn);
	});

	it("deletes nothing for a session id that is not a UUID", async () => {
		const { root, runtime, connections } = setup();
		const store = conversationsIn(root, "plain");
		await runtime.quota(undefined);
		await must(connections[0], "connection 0").process.exited;
		expect(store.files()).toEqual(
			[...userFiles, "fake-session.db", "fake-session.db-shm", "fake-session.db-wal", "fake-session.meta"].sort(),
		);
	});
});

describe("bridged update cleanliness and generated skill cleanup", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	it("renders Antigravity tool activity according to toolActivityMode (compact default, off, full)", async () => {
		const { runtime } = setup();
		const compact = await drain(
			runtime.stream(
				model,
				{ tools, messages: [user("emit tool activity")] },
				{ sessionId: "tool-compact", apiKey: "test-key" },
			),
		);
		const compactThinking = compact.content
			.filter((block) => block.type === "thinking")
			.map((block) => block.thinking)
			.join("\n");
		expect(compactThinking).toContain("Reasoning");
		expect(compactThinking).toContain("[Antigravity plan]");
		expect(compactThinking).toContain("[Antigravity tool: pi_echo — in_progress]");
		expect(compactThinking).not.toContain("[Antigravity tool update:");

		runtime.setToolActivityMode("off");
		const off = await drain(
			runtime.stream(
				model,
				{ tools, messages: [user("emit tool activity")] },
				{ sessionId: "tool-off", apiKey: "test-key" },
			),
		);
		const offThinking = off.content
			.filter((block) => block.type === "thinking")
			.map((block) => block.thinking)
			.join("\n");
		expect(offThinking).toContain("Reasoning");
		expect(offThinking).toContain("[Antigravity plan]");
		expect(offThinking).not.toContain("[Antigravity tool:");
		expect(offThinking).not.toContain("[Antigravity tool update:");

		runtime.setToolActivityMode("full");
		const full = await drain(
			runtime.stream(
				model,
				{ tools, messages: [user("emit tool activity")] },
				{ sessionId: "tool-full", apiKey: "test-key" },
			),
		);
		const fullThinking = full.content
			.filter((block) => block.type === "thinking")
			.map((block) => block.thinking)
			.join("\n");
		expect(fullThinking).toContain("[Antigravity tool: pi_echo — in_progress]");
		expect(fullThinking).toContain("[Antigravity tool update: tc-1 — completed]");
	});

	it("preserves user-authored skills/system/run-workflow/SKILL.md created during a session", async () => {
		const userCwd = fs.mkdtempSync(path.join(os.tmpdir(), "acp-skill-user-"));
		roots.push(userCwd);
		vi.spyOn(process, "cwd").mockReturnValue(userCwd);

		const { runtime } = setup();
		const first = await turn(runtime, [user("hello")], "skill-user-preserve");
		expect(first.stopReason).toBe("stop");

		const userFile = path.join(userCwd, "skills", "system", "run-workflow", "SKILL.md");
		fs.mkdirSync(path.dirname(userFile), { recursive: true });
		fs.writeFileSync(userFile, "# user-authored\n");

		await runtime.closeSession("skill-user-preserve");
		expect(fs.existsSync(userFile)).toBe(true);
		expect(fs.readFileSync(userFile, "utf8")).toBe("# user-authored\n");
	});
});

describe("closed connection eviction and retry recovery", () => {
	it("evicts a timed-out binding even if process.alive lingers after close() and recovers on Pi retry", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "acp-retry-eviction-"));
		roots.push(root);
		const log = path.join(root, "calls.jsonl");
		fs.writeFileSync(log, "");
		const store = new AcpSessionStore(path.join(root, "sessions.json"));
		const connections: AntigravityAcpConnection[] = [];
		const realCloses: Array<() => Promise<void>> = [];
		const runtime = new AntigravityRuntime(
			(options) => {
				const connection = new AntigravityAcpConnection({
					...options,
					command: process.execPath,
					args: [fakeAgent],
					env: { ...process.env, FAKE_AGENT_LOG_FILE: log },
					// far above the answer of the first turn on a loaded machine (60 ms flaked); the second one hangs
					promptIdleTimeoutMs: 3_000,
				});
				const realClose = connection.process.close.bind(connection.process);
				realCloses.push(realClose);
				// Simulate close() returning while the OS child still reports alive === true
				// (e.g. slow teardown or unkillable child grace period).
				if (connections.length === 0) {
					connection.process.close = async () => undefined;
				}
				connections.push(connection);
				return connection;
			},
			"yolo",
			store,
		);
		runtimes.push(runtime);

		try {
			const first = await turn(runtime, [user("hello")], "retry-recovery");
			expect(first.stopReason).toBe("stop");
			expect(store.get("retry-recovery")).toBeDefined();

			let attempt = 0;
			const scheduled: string[] = [];
			const retried = await retryAssistantCall(
				async () => {
					attempt += 1;
					const text = attempt === 1 ? "hang" : "hello again";
					return drain(
						runtime.stream(
							model,
							{
								messages: [user("hello"), first, user(text, 2)],
							},
							{ sessionId: "retry-recovery", apiKey: "test-key" },
						),
					);
				},
				{ enabled: true, maxRetries: 1, baseDelayMs: 10 },
				undefined,
				{
					onRetryScheduled: (_attempt, _max, _delay, errorMessage) => {
						scheduled.push(errorMessage);
					},
				},
			);

			expect(attempt).toBe(2);
			expect(scheduled).toEqual([expect.stringContaining("timed out")]);
			expect(retried.stopReason).toBe("stop");
			expect(retried.content).toEqual([
				{ type: "thinking", thinking: "Checking" },
				{ type: "text", text: "Hello" },
			]);
			expect(connections).toHaveLength(2);
			expect((await runtime.snapshot()).processes[0]?.restored).toBe(true);
		} finally {
			await Promise.allSettled(realCloses.map((close) => close()));
		}
	});

	it("evicts a closed binding before the child finishes exiting when the next turn arrives", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "acp-closed-between-turns-"));
		roots.push(root);
		const store = new AcpSessionStore(path.join(root, "sessions.json"));
		const connections: AntigravityAcpConnection[] = [];
		const realCloses: Array<() => Promise<void>> = [];
		const runtime = new AntigravityRuntime(
			(options) => {
				const connection = new AntigravityAcpConnection({
					...options,
					command: process.execPath,
					args: [fakeAgent],
				});
				const realClose = connection.process.close.bind(connection.process);
				realCloses.push(realClose);
				if (connections.length === 0) {
					connection.process.close = async () => undefined;
				}
				connections.push(connection);
				return connection;
			},
			"yolo",
			store,
		);
		runtimes.push(runtime);

		try {
			const first = await turn(runtime, [user("hello")], "between-turns");
			expect(first.stopReason).toBe("stop");
			await must(connections[0], "connection 0").close();
			expect(must(connections[0], "connection 0").closed).toBe(true);
			expect(must(connections[0], "connection 0").process.alive).toBe(true);

			const second = await turn(runtime, [user("hello"), first, user("next", 2)], "between-turns");
			expect(second.stopReason).toBe("stop");
			expect(connections).toHaveLength(2);
			expect((await runtime.snapshot()).processes[0]?.restored).toBe(true);
			expect(store.get("between-turns")).toBeDefined();
		} finally {
			await Promise.allSettled(realCloses.map((close) => close()));
		}
	});

	it("completes binding eviction before failing the stream when process teardown is slow", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "acp-slow-teardown-"));
		roots.push(root);
		const store = new AcpSessionStore(path.join(root, "sessions.json"));
		const connections: AntigravityAcpConnection[] = [];
		const runtime = new AntigravityRuntime(
			(options) => {
				const connection = new AntigravityAcpConnection({
					...options,
					command: process.execPath,
					args: [fakeAgent],
					promptIdleTimeoutMs: 60,
				});
				const realClose = connection.process.close.bind(connection.process);
				connection.process.close = async () => {
					await new Promise((resolve) => setTimeout(resolve, 150));
					await realClose();
				};
				connections.push(connection);
				return connection;
			},
			"yolo",
			store,
		);
		runtimes.push(runtime);

		const failed = await turn(runtime, [user("hang")], "slow-teardown");
		expect(failed.stopReason).toBe("error");
		expect(failed.errorMessage).toContain("timed out");
		expect((await runtime.snapshot()).bindings).toBe(0);
		expect(connections[0]?.process.alive).toBe(false);
	});

	it("commits consumed tool continuation context before awaiting prompt completion so retry does not resend external-delta or user prompt", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "acp-tool-continuation-retry-"));
		roots.push(root);
		const log = path.join(root, "calls.jsonl");
		fs.writeFileSync(log, "");
		const store = new AcpSessionStore(path.join(root, "sessions.json"));
		const runtime = new AntigravityRuntime(
			(options) =>
				new AntigravityAcpConnection({
					...options,
					command: process.execPath,
					args: [fakeAgent],
					env: { ...process.env, FAKE_AGENT_LOG_FILE: log, FAKE_BRIDGE_DELAY_MS: "15000" },
					// Far below the "bridge delayed" stall, far above a cold start under load (80 and 250 ms flaked).
					promptIdleTimeoutMs: 3_000,
				}),
			"yolo",
			store,
		);
		runtimes.push(runtime);

		const initialContext = normalizeContext({
			tools,
			messages: [user("use bridge delayed")],
		});
		const first = await drain(runtime.stream(model, initialContext, { sessionId: "cont-retry", apiKey: "test-key" }));
		expect(first.stopReason).toBe("toolUse");
		const call = first.content.find((block) => block.type === "toolCall");
		if (call?.type !== "toolCall") throw new Error("missing tool call");

		const contContext = normalizeContext({
			messages: [
				...initialContext.messages,
				first,
				{
					role: "toolResult",
					toolCallId: call.id,
					toolName: call.name,
					content: [{ type: "text", text: "bridge-output-payload" }],
					isError: false,
					timestamp: 2,
				},
			],
		});

		// Continuation delivers the tool result to ACP, then stalls during "bridge delayed" (15 s > 3 s watchdog).
		const stalled = await drain(runtime.stream(model, contContext, { sessionId: "cont-retry", apiKey: "test-key" }));
		expect(stalled.stopReason).toBe("error");
		expect(stalled.errorMessage).toContain("timed out");
		expect(store.get("cont-retry")?.messageCount).toBe(contContext.messages.length);

		// Retry on the restored session must send only WARM_CONTINUATION without external-delta or duplicate user prompt.
		const retried = await drain(runtime.stream(model, contContext, { sessionId: "cont-retry", apiKey: "test-key" }));
		expect(retried.stopReason).toBe("stop");
		const prompts = fs
			.readFileSync(log, "utf8")
			.trim()
			.split("\n")
			.filter(Boolean)
			.map((line) => JSON.parse(line) as { method: string; prompt?: Array<{ type: string; text?: string }> })
			.filter((entry) => entry.method === "session/prompt");
		expect(prompts).toHaveLength(2);
		expect(prompts[1]?.prompt).toEqual([
			{
				type: "text",
				text: "Continue the current Pi user request already given in this session. Incorporate the latest tool results without repeating completed tool actions.",
			},
		]);
	});
});
