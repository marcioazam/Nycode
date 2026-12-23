// Runtime settings of docs/settings.md, part 3: cacheWarming, the notices.* transcript notices,
// compaction.calibrateCharsPerToken and sessionShareDestination. The TUI-only ones read the screen of the app in a
// private tmux server; the provider's cache usage and reasoning-drop diagnostics come through a relay (see startRelay).
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { test as base, describe, expect } from "vitest";
import {
	answerSummaries,
	lastHistory,
	SCRIPTED_SUMMARY,
	sessionFiles,
	withUsage,
} from "../sessions/session-helpers.ts";
import { waitFor } from "../support/cli.ts";
import { type FakeLlm, lastUserText, reply, startFakeLlm } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, fakeProviders, SAFE_PATH, type Sandbox } from "../support/sandbox.ts";
import { startTui, type Tui, type TuiOptions } from "../support/tmux.ts";
import { command, ready, settled, squash, submit } from "../tui-ui/helpers.ts";

interface Rig {
	llm: FakeLlm;
	box: Sandbox;
	/** Starts the interactive app in the rig's sandbox and resolves once the editor is up. */
	open(options?: TuiOptions): Promise<Tui>;
	/** Runs `close` after the test, before the sandbox goes away. */
	onClose(close: () => Promise<void> | void): void;
}

/** One fake provider, sandbox and (optionally) tmux server per test, so the tests of a file run concurrently. */
const test = base.extend<{ rig: Rig }>({
	// biome-ignore lint/correctness/noEmptyPattern: vitest requires a destructuring pattern as the first argument
	rig: async ({}, use) => {
		const llm = await startFakeLlm();
		const box = createSandbox({ llm });
		const closers: Array<() => Promise<void> | void> = [];
		await use({
			llm,
			box,
			open: async (options) => {
				const tui = startTui(box, options);
				closers.push(() => tui.close());
				await tui.waitFor("the editor", ready, 40_000);
				return tui;
			},
			onClose: (close) => void closers.push(close),
		});
		for (const close of closers.reverse()) await close();
		box.cleanup();
		await llm.close();
	},
});

const listen = async (server: ReturnType<typeof createServer>): Promise<{ url: string; close(): Promise<void> }> => {
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	return {
		url: `http://127.0.0.1:${port}`,
		close: () =>
			new Promise<void>((resolve) => {
				server.closeAllConnections();
				server.close(() => resolve());
			}),
	};
};

/** The text of the session file (the first one under the default session directory), "" before it exists. */
function sessionText(box: Sandbox): string {
	// The app (unlike the RPC runs) keeps its sessions in the default directory under the agent dir.
	const [file] = sessionFiles(join(box.agentDir, "sessions"));
	return file ? readFileSync(file, "utf8") : "";
}

/**
 * fake/mwarm: priced, with a 30 s prompt cache lifetime: the refresh timer is min(90%, ttl - 10 s) = 20 s after the
 * request. A refresh is priced on the last recorded turn, so the first turn must be recorded by then; the 1 s and 5 s
 * timers of shorter lifetimes lost that race on a loaded machine and warming stopped ("cache economics unavailable").
 */
const WARM_MODEL = {
	id: "mwarm",
	name: "Fake warm",
	input: ["text"],
	contextWindow: 64_000,
	maxTokens: 4096,
	cost: { input: 1000, output: 2000, cacheRead: 0, cacheWrite: 0 },
	promptCache: { short: 30 },
};

function withWarmModel(target: Pick<Rig, "llm" | "box">, settings: Record<string, unknown> = {}): void {
	const providers = fakeProviders(target.llm) as { fake: { models: object[] } };
	providers.fake.models.push(WARM_MODEL);
	target.box.writeAgent("models.json", JSON.stringify({ providers }));
	target.box.setSettings({ defaultModel: "mwarm", ...settings });
}

/** A first turn of 1000 prompt tokens: at the fake model's price a lost cache entry is worth the refresh. */
const firstTurn = (target: Pick<Rig, "llm">) => target.llm.script(withUsage(reply("WARM-ME"), 1000));

describe.concurrent("cacheWarming", () => {
	test("K4-1 by default a refresh request replays the turn with a one-token cap once the cache nears expiry", async ({
		rig,
	}) => {
		const { llm, box } = rig;
		withWarmModel(rig);
		firstTurn(rig);
		const rpc = startRpc(box);
		try {
			await rpc.prompt("hello");
			const [turn, refresh] = await waitFor(
				"the refresh request",
				() => llm.turns().length >= 2 && llm.turns(),
				15_000,
			);
			expect(turn?.body.max_completion_tokens).toBe(4096);
			expect(refresh?.body.max_completion_tokens).toBe(1);
			expect(refresh?.body.messages).toEqual(turn?.body.messages);
			expect(refresh?.body.model).toBe("mwarm");
		} finally {
			await rpc.close();
		}
	});

	test("K4-1 off: /session reports warming disabled and no refresh went out", async ({ rig }) => {
		const { llm } = rig;
		// The status line is the proof here; the run settles well before any refresh timer, so the provider-side proof
		// of absence is the next test.
		withWarmModel(rig, { cacheWarming: "off" });
		firstTurn(rig);
		const tui = await rig.open();
		await submit(tui, "hello");
		await tui.waitFor("the reply", (s) => s.includes("WARM-ME"));
		await tui.waitFor("idle", settled);
		await command(tui, "/session");
		const screen = squash(await tui.waitFor("the session info", (s) => s.includes("Cache Warming")));
		expect(screen).toContain("Mode: off Status: Inactive (cache warming disabled)");
		expect(llm.turns()).toHaveLength(1);
	});

	test("K4-1 off: no refresh reaches the provider by the time a default-mode session started after it has refreshed", async ({
		rig,
	}) => {
		// Absence needs a clock and the suite has no fixed waits: a second session in the default mode, whose request
		// goes out after this one's, refreshes 20 s after it. By then a timer that `off` failed to stop would have fired.
		const { llm, box } = rig;
		withWarmModel(rig, { cacheWarming: "off" });
		firstTurn(rig);
		const off = startRpc(box);
		rig.onClose(async () => void (await off.close()));
		await off.prompt("hello");

		const controlLlm = await startFakeLlm();
		rig.onClose(() => controlLlm.close());
		const control = { llm: controlLlm, box: createSandbox({ llm: controlLlm }) };
		rig.onClose(() => control.box.cleanup());
		withWarmModel(control);
		firstTurn(control);
		const warm = startRpc(control.box);
		rig.onClose(async () => void (await warm.close()));
		await warm.prompt("hello");
		await waitFor("the default-mode session's refresh", () => controlLlm.turns().length >= 2, 15_000);

		expect(llm.turns()).toHaveLength(1);
	});

	test("K4-1 streaming warms only during a run: once the run settles /session reports it stopped", async ({ rig }) => {
		const { llm } = rig;
		// The 30 s model on purpose: with a 1 s timer a run still streaming after 1 s gets a refresh this mode allows. The
		// status line is what proves warming stopped at settle; a run left scheduled would show "Decision in ...".
		withWarmModel(rig, { cacheWarming: "streaming" });
		firstTurn(rig);
		const tui = await rig.open();
		await submit(tui, "hello");
		await tui.waitFor("the reply", (s) => s.includes("WARM-ME"));
		await tui.waitFor("idle", settled);
		await command(tui, "/session");
		const screen = squash(await tui.waitFor("the session info", (s) => s.includes("Cache Warming")));
		expect(screen).toContain("Mode: streaming Status: Inactive (agent run settled)");
		expect(llm.turns()).toHaveLength(1);
	});

	test("K4-1 a model without a cache lifetime is not warmed, whatever the mode", async ({ rig }) => {
		const { llm, box } = rig;
		box.setSettings({ cacheWarming: "idle" });
		llm.script(withUsage(reply("NO-TTL"), 1000));
		const tui = await rig.open();
		await submit(tui, "hello");
		await tui.waitFor("the reply", (s) => s.includes("NO-TTL"));
		await tui.waitFor("idle", settled);
		await command(tui, "/session");
		const screen = squash(await tui.waitFor("the session info", (s) => s.includes("Cache Warming")));
		expect(screen).toContain("Mode: idle Status: Inactive (cache lifetime unavailable)");
		expect(llm.turns()).toHaveLength(1);
	});

	test("K4-2 notices.cacheWarming shows what the refresh cost", async ({ rig }) => {
		withWarmModel(rig, { notices: { cacheWarming: true } });
		firstTurn(rig);
		const tui = await rig.open();
		await submit(tui, "hello");
		// Refresh usage: 10 input at 1000 and 5 output at 2000 per million tokens.
		await tui.waitFor("the cache warming notice", (s) => s.includes("Cache warmed: $0.02"), 20_000);
	});

	test("K4-2 notices.cacheWarming false: the refresh still happens and is recorded, with no notice", async ({
		rig,
	}) => {
		const { llm, box } = rig;
		withWarmModel(rig, { notices: { cacheWarming: false } });
		firstTurn(rig);
		const tui = await rig.open();
		await submit(tui, "hello");
		await waitFor("the refresh in the session file", () => sessionText(box).includes('"kind":"cache_warm"'), 20_000);
		await tui.waitFor("idle", settled);
		expect(llm.turns()).toHaveLength(2);
		expect(tui.pane()).not.toContain("Cache warmed");
	});
});

/** Mutates the `message` of one Anthropic `message_start` event. */
type StartPatch = (message: Record<string, unknown>) => void;

/**
 * A relay in front of the fake provider that rewrites the `message_start` event of the replies whose prompt it knows:
 * the fake provider reports only input and output tokens and no input transformations, and two notices need cache
 * usage and the provider's reasoning-drop diagnostics. Requests and scripted replies stay with the fake provider.
 */
async function startRelay(llm: FakeLlm, patchFor: (userText: string) => StartPatch | undefined) {
	const server = createServer((req, res) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => chunks.push(chunk));
		req.on("end", () => {
			const raw = Buffer.concat(chunks);
			const body = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
			const patch = patchFor(lastUserText({ protocol: "anthropic", path: "", headers: {}, body, turn: 0 }));
			const upstream = httpRequest(
				`${llm.url}${req.url ?? ""}`,
				{ method: "POST", headers: { "content-type": "application/json" } },
				(answer) => {
					const parts: Buffer[] = [];
					answer.on("data", (chunk: Buffer) => parts.push(chunk));
					answer.on("end", () => {
						const frames = Buffer.concat(parts)
							.toString("utf8")
							.split("\n\n")
							.map((frame) => {
								if (!patch || !frame.startsWith("event: message_start\n")) return frame;
								const event = JSON.parse(frame.slice(frame.indexOf("data: ") + 6)) as {
									message: Record<string, unknown>;
								};
								patch(event.message);
								return `event: message_start\ndata: ${JSON.stringify(event)}`;
							});
						res.writeHead(answer.statusCode ?? 200, { "content-type": "text/event-stream" });
						res.end(frames.join("\n\n"));
					});
				},
			);
			upstream.end(raw);
		});
	});
	return listen(server);
}

describe.concurrent("notices", () => {
	const ALL_ON = { cacheMisses: true, compactionCosts: true, reasoningDrops: true };
	const ALL_OFF = { cacheMisses: false, compactionCosts: false, reasoningDrops: false };

	/**
	 * fakeant/a1 (priced) behind the relay. Turn "cache one" writes 30000 tokens to the cache; turn "cache two" bills the
	 * whole 30100-token prompt as plain input (a miss) and reports one dropped thinking block.
	 */
	async function relayed(rig: Rig, notices: Record<string, boolean>): Promise<Tui> {
		const { llm, box, onClose } = rig;
		const relay = await startRelay(llm, (user) => {
			if (user === "cache one")
				return (message) => {
					message.usage = { input_tokens: 100, output_tokens: 1, cache_creation_input_tokens: 30_000 };
				};
			if (user === "cache two")
				return (message) => {
					message.usage = { input_tokens: 30_100, output_tokens: 1 };
					message.input_transformations = [
						{ type: "thinking_dropped", path: "messages.1", reason: "signature_invalid" },
					];
				};
			return undefined;
		});
		onClose(() => relay.close());
		const providers = fakeProviders(llm) as { fakeant: { baseUrl: string; models: object[] } };
		providers.fakeant.baseUrl = relay.url;
		providers.fakeant.models = providers.fakeant.models.map((model) => ({
			...model,
			cost: { input: 1000, output: 2000, cacheRead: 0, cacheWrite: 0 },
		}));
		box.writeAgent("models.json", JSON.stringify({ providers }));
		box.setSettings({
			defaultProvider: "fakeant",
			defaultModel: "a1",
			compaction: { keepRecentTokens: 5 },
			notices,
		});
		llm.script(reply("ONE"), reply("TWO"), reply(SCRIPTED_SUMMARY));
		const tui = await rig.open();
		for (const [prompt, answer] of [
			["cache one", "ONE"],
			["cache two", "TWO"],
		] as const) {
			await submit(tui, prompt);
			await tui.waitFor(`the answer ${answer}`, (s) => s.includes(answer));
			await tui.waitFor("idle", settled);
		}
		return tui;
	}

	test("K4-2 notices.cacheMisses and notices.reasoningDrops show the re-billed prompt and the dropped block", async ({
		rig,
	}) => {
		const tui = await relayed(rig, ALL_ON);
		const screen = squash(tui.pane());
		expect(screen).toContain("Cache miss: 30k tokens re-billed (~$30.10)");
		expect(screen).toContain("Anthropic dropped 1 thinking block: signature_invalid (details in session)");
	});

	test("K4-2 notices.compactionCosts shows the tokens and price the summary was billed", async ({ rig }) => {
		const tui = await relayed(rig, ALL_ON);
		await command(tui, "/compact");
		// The summary request: 10 input at 1000 and 5 output at 2000 per million tokens.
		await tui.waitFor("the compaction cost", (s) => s.includes("Compaction: 15 tokens billed (~$0.02)"), 20_000);
	});

	test("K4-2 with every notice false the same session shows none of them", async ({ rig }) => {
		const { llm } = rig;
		const tui = await relayed(rig, ALL_OFF);
		await command(tui, "/compact");
		await tui.waitFor("the compaction card", (s) => s.includes("compactado"), 20_000);
		await tui.waitFor("idle", settled);
		const screen = squash(tui.pane());
		expect(llm.turns()).toHaveLength(3);
		expect(screen).not.toContain("Cache miss");
		expect(screen).not.toContain("dropped 1 thinking block");
		expect(screen).not.toContain("tokens billed");
	});
});

describe.concurrent("compaction.calibrateCharsPerToken", () => {
	const FILLER = "lorem ipsum dolor ".repeat(22);

	/**
	 * Four 400-character prompts, the last answer reporting 20000 prompt tokens (far more than the characters suggest),
	 * then a manual compaction and one more prompt: the user messages that request still carries were kept.
	 */
	async function keptAfterCompaction(rig: Rig, calibrate: boolean | undefined): Promise<string[]> {
		const { llm, box } = rig;
		box.setSettings({
			compaction: {
				keepRecentTokens: 250,
				...(calibrate === undefined ? {} : { calibrateCharsPerToken: calibrate }),
			},
		});
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(reply("ok1"), reply("ok2"), reply("ok3"), withUsage(reply("ok4"), 20_000), reply("after"));
		const rpc = startRpc(box);
		try {
			for (const n of [1, 2, 3, 4]) await rpc.prompt(`MARK${n} ${FILLER}`);
			const compacted = await rpc.request({ type: "compact" }, 60_000);
			expect(compacted).toMatchObject({ command: "compact", success: true });
			await rpc.prompt("NEXT");
			return lastHistory(llm).map((text) => text.slice(0, 5));
		} finally {
			await rpc.close();
		}
	}

	test("K4-3 true measures the messages against the reported usage: they weigh more, so fewer stay verbatim", async ({
		rig,
	}) => {
		expect(await keptAfterCompaction(rig, true)).toEqual(["The c", "MARK3", "MARK4", "NEXT"]);
	});

	test("K4-3 false estimates four characters per token: one more prompt stays verbatim", async ({ rig }) => {
		expect(await keptAfterCompaction(rig, false)).toEqual(["The c", "MARK2", "MARK3", "MARK4", "NEXT"]);
	});

	test("K4-3 the default is false", async ({ rig }) => {
		expect(await keptAfterCompaction(rig, undefined)).toEqual(["The c", "MARK2", "MARK3", "MARK4", "NEXT"]);
	});
});

describe.concurrent("sessionShareDestination", () => {
	/** A `gh` on the sandbox PATH that logs its arguments and answers `gist create` with a gist URL. */
	function fakeGh(box: Sandbox): { env: Record<string, string>; calls: () => string[] } {
		const bin = join(box.root, "bin");
		const log = join(box.root, "gh.log");
		mkdirSync(bin, { recursive: true });
		writeFileSync(
			join(bin, "gh"),
			`#!/bin/sh\necho "$@" >> '${log}'\ncase "$1 $2" in "gist create") echo https://gist.github.com/e2e/abc123;; esac\nexit 0\n`,
		);
		chmodSync(join(bin, "gh"), 0o755);
		return {
			env: { PATH: `${bin}:${SAFE_PATH}` },
			calls: () => {
				try {
					return readFileSync(log, "utf8").split("\n").filter(Boolean);
				} catch {
					return [];
				}
			},
		};
	}

	/** A Radius gateway on loopback that stores uploads and answers them with an artifact URL. */
	async function startGateway(rig: Rig): Promise<{ url: string; uploads: string[] }> {
		const uploads: string[] = [];
		const gateway = await listen(
			createServer((req, res) => {
				req.resume();
				req.on("end", () => {
					if (req.method === "POST" && (req.url ?? "").startsWith("/v1/artifacts")) {
						uploads.push(`${req.url} ${req.headers.authorization ?? ""}`);
						res.writeHead(200, { "content-type": "application/json" });
						res.end(JSON.stringify({ artifact: { canonical_url: "https://radius.example/a/42" } }));
						return;
					}
					res.writeHead(404, { "content-type": "application/json" });
					res.end("{}");
				});
			}),
		);
		rig.onClose(() => gateway.close());
		return { url: gateway.url, uploads };
	}

	/** Runs `/share` after one turn; `radius` points the app at a gateway and stores a login for it. */
	async function share(rig: Rig, destination: string | undefined, radius: boolean) {
		const { llm, box } = rig;
		const gh = fakeGh(box);
		const gateway = radius ? await startGateway(rig) : undefined;
		if (gateway) {
			box.writeAgent(
				"auth.json",
				JSON.stringify({
					radius: { type: "oauth", access: "tok-e2e", refresh: "ref", expires: Date.now() + 3_600_000 },
				}),
			);
		}
		if (destination) box.setSettings({ sessionShareDestination: destination });
		llm.script(reply("SHARED"));
		const tui = await rig.open({
			env: { ...gh.env, ...(gateway ? { NYCODE_RADIUS_GATEWAY: gateway.url } : {}) },
		});
		await submit(tui, "hello");
		await tui.waitFor("the reply", (s) => s.includes("SHARED"));
		await tui.waitFor("idle", settled);
		await command(tui, "/share");
		return { tui, gh, uploads: gateway?.uploads ?? [] };
	}
	const GIST = /^gist create --public=false \/tmp\/nycode-share-[^/]+\/session\.html$/;

	test("K4-4 the default (auto) with a Radius login uploads there and never calls gh", async ({ rig }) => {
		const { tui, gh, uploads } = await share(rig, undefined, true);
		await tui.waitFor("the Radius link", (s) => s.includes("Share URL: https://radius.example/a/42"));
		expect(uploads).toEqual(["/v1/artifacts?visibility=organization&title=Nycode+session Bearer tok-e2e"]);
		expect(gh.calls()).toEqual([]);
	});

	test("K4-4 the default (auto) without a Radius login creates a private gist", async ({ rig }) => {
		const { tui, gh } = await share(rig, undefined, false);
		const screen = await tui.waitFor("the gist link", (s) => s.includes("Gist: https://gist.github.com/e2e/abc123"));
		expect(squash(screen)).toContain("Set NYCODE_SHARE_VIEWER_URL to also get a viewer link.");
		const [auth, create] = gh.calls();
		expect(auth).toBe("auth status");
		expect(create).toMatch(GIST);
	});

	test("K4-4 gist skips Radius even with a Radius login", async ({ rig }) => {
		const { tui, gh, uploads } = await share(rig, "gist", true);
		await tui.waitFor("the gist link", (s) => s.includes("Gist: https://gist.github.com/e2e/abc123"));
		expect(gh.calls()[1]).toMatch(GIST);
		expect(uploads).toEqual([]);
	});

	test("K4-4 radius with a login uploads there, like auto", async ({ rig }) => {
		const { tui, gh, uploads } = await share(rig, "radius", true);
		await tui.waitFor("the Radius link", (s) => s.includes("Share URL: https://radius.example/a/42"));
		expect(uploads).toHaveLength(1);
		expect(gh.calls()).toEqual([]);
	});

	test("K4-4 radius without a login refuses and never falls back to a gist", async ({ rig }) => {
		const { tui, gh } = await share(rig, "radius", false);
		const screen = await tui.waitFor("the refusal", (s) => s.includes("Radius authentication is not configured"));
		expect(squash(screen)).toContain("Radius authentication is not configured. Run '/login radius' first.");
		expect(gh.calls()).toEqual([]);
	});
});
