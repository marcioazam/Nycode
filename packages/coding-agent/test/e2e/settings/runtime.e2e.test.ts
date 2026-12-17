// Runtime settings of docs/settings.md, part 1 ("Network and retries", "Shell", "Model and thinking", "Tools"): each
// key is set in the sandbox's agent-dir settings.json and the effect is read from what reaches the fake provider, the
// tool results, stderr and the files a fake program writes.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { createServer, request as httpRequest, type IncomingMessage, type Server } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import type { AddressInfo, Socket } from "node:net";
import { connect } from "node:net";
import { join } from "node:path";
import { describe, expect } from "vitest";
import {
	answerSummaries,
	compactionEvents,
	SCRIPTED_SUMMARY,
	sessionDirArgs,
	sessionTest as test,
	withUsage,
} from "../sessions/session-helpers.ts";
import { jsonLines, runCli } from "../support/cli.ts";
import { arrivals, type FakeLlm, httpError, reply, stall, toolCall, toolResults } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { fakeProviders, NO_RECOVERY, SAFE_PATH, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, runTools } from "../tools/helpers.ts";

/** A forward proxy on 127.0.0.1 that records what it is asked and forwards every target to `upstream`. */
interface Proxy {
	url: string;
	/** `CONNECT host:port` or `METHOD absolute-url`, in arrival order. */
	seen: string[];
	close(): Promise<void>;
}

async function startProxy(upstream: FakeLlm): Promise<Proxy> {
	const seen: string[] = [];
	const sockets = new Set<Socket>();
	const target = new URL(upstream.url);
	const server: Server = createServer((req: IncomingMessage, res) => {
		seen.push(`${req.method} ${req.url}`);
		const forward = httpRequest(
			{
				host: target.hostname,
				port: Number(target.port),
				method: req.method,
				path: new URL(req.url ?? "/").pathname,
				headers: req.headers,
			},
			(answer) => {
				res.writeHead(answer.statusCode ?? 502, answer.headers);
				answer.pipe(res);
			},
		);
		req.pipe(forward);
	});
	server.on("connect", (req, client: Socket, head) => {
		seen.push(`CONNECT ${req.url}`);
		const upstreamSocket = connect(Number(target.port), target.hostname, () => {
			client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			upstreamSocket.write(head);
			upstreamSocket.pipe(client);
			client.pipe(upstreamSocket);
		});
		sockets.add(client);
		sockets.add(upstreamSocket);
		client.on("error", () => upstreamSocket.destroy());
		upstreamSocket.on("error", () => client.destroy());
	});
	server.on("connection", (socket) => sockets.add(socket));
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	return {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		seen,
		close: () =>
			new Promise<void>((resolve) => {
				for (const socket of sockets) socket.destroy();
				server.close(() => resolve());
			}),
	};
}

/** Runs `body` with a proxy that is closed afterwards (tests of the file run concurrently, so no shared hook). */
async function withProxy(llm: FakeLlm, body: (proxy: Proxy) => Promise<void>): Promise<void> {
	const proxy = await startProxy(llm);
	try {
		await body(proxy);
	} finally {
		await proxy.close();
	}
}

/** Tool results the model saw in its latest request, joined. */
function lastResults(llm: FakeLlm): string {
	const last = llm.turns().at(-1);
	return last ? toolResults(last).join("\n") : "";
}

/** Rewrites models.json so `fake` lives at `baseUrl` (the rest of the fake providers stay). */
function pointFakeAt(box: Sandbox, llm: FakeLlm, baseUrl: string): void {
	const providers = fakeProviders(llm) as Record<string, Record<string, unknown>>;
	box.writeAgent(
		"models.json",
		`${JSON.stringify({ providers: { ...providers, fake: { ...providers.fake, baseUrl } } })}\n`,
	);
}

describe.concurrent("httpProxy", () => {
	test("a non-loopback provider host goes through the proxy; without the key the same request fails to resolve", async ({
		llm,
		box,
	}) => {
		await withProxy(llm, async (proxy) => {
			pointFakeAt(box, llm, `http://fake-llm.invalid:${new URL(llm.url).port}/v1`);
			llm.script(reply("VIA-PROXY"));
			box.setSettings({ httpProxy: proxy.url, ...NO_RECOVERY });
			const run = await runCli(box, ["-p", "ping"]);
			expect(run.code, run.stderr).toBe(0);
			expect(run.stdout).toContain("VIA-PROXY");
			expect(llm.turns()).toHaveLength(1);
			expect(proxy.seen.join("\n")).toContain("fake-llm.invalid");

			// Contrast: the same provider host without httpProxy reaches neither the proxy nor the fake provider.
			const before = proxy.seen.length;
			box.setSettings({ ...NO_RECOVERY });
			const direct = await runCli(box, ["-p", "ping"]);
			expect(direct.code).toBe(1);
			expect(proxy.seen).toHaveLength(before);
			expect(llm.turns()).toHaveLength(1);
		});
	});

	test("a loopback provider host bypasses the proxy: the request goes direct", async ({ llm, box }) => {
		await withProxy(llm, async (proxy) => {
			llm.script(reply("DIRECT-LOOPBACK"));
			box.setSettings({ httpProxy: proxy.url });
			const run = await runCli(box, ["-p", "ping"]);
			expect(run.code, run.stderr).toBe(0);
			expect(run.stdout).toContain("DIRECT-LOOPBACK");
			expect(proxy.seen).toEqual([]);
			expect(llm.turns()).toHaveLength(1);
		});
	});
});

describe.concurrent("httpIdleTimeoutMs", () => {
	test("a reply that stalls mid-stream is cut after the idle timeout, not before", async ({ llm, box }) => {
		box.setSettings({ httpIdleTimeoutMs: 2000, ...NO_RECOVERY });
		llm.script(stall("PARTIAL-THEN-SILENCE"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("UND_ERR_BODY_TIMEOUT");
		expect(run.ms).toBeGreaterThanOrEqual(2000);
		expect(llm.turns()).toHaveLength(1);
	});

	test("a smaller value cuts the same stall sooner than a larger one", async ({ llm, box }) => {
		// Measured from the stalled request's arrival to the CLI's exit, so the CLI's startup stays out: a loaded host
		// stretches it by seconds (a 600 ms run took 5.6 s in a gate on 2026-12-17), more than the 2.4 s under test.
		const at = arrivals(llm);
		const cuts: number[] = [];
		for (const httpIdleTimeoutMs of [600, 3000]) {
			box.setSettings({ httpIdleTimeoutMs, ...NO_RECOVERY });
			llm.script(stall("PARTIAL-THEN-SILENCE"));
			const seen = at.length;
			const run = await runCli(box, ["-p", "ping"]);
			const ended = Date.now();
			expect(run.code).toBe(1);
			expect(at).toHaveLength(seen + 1);
			cuts.push(ended - (at[seen] ?? ended));
		}
		// Both cuts happen no earlier than their timeout; the larger one keeps the stalled request open at least 3000 ms.
		expect(cuts[1]).toBeGreaterThanOrEqual(3000);
		expect(cuts[0]).toBeLessThan(cuts[1] ?? 0);
	});
});

describe.concurrent("retry delay ceilings", () => {
	test("retry.maxAgentDelayMs caps the backoff the retry announces (auto_retry_start.delayMs)", async ({
		llm,
		box,
	}) => {
		const delays: unknown[] = [];
		for (const retry of [{ baseDelayMs: 30_000, maxAgentDelayMs: 150 }, { baseDelayMs: 400 }]) {
			box.setSettings({ retry, harness: { autoResume: false } });
			llm.script(httpError(500, "E2E-AGENT-CAP"), reply("AFTER-RETRY"));
			const run = await runCli(box, ["--mode", "json", "-p", "ping"]);
			expect(run.code, run.stderr).toBe(0);
			delays.push(jsonLines(run.stdout).find((record) => record.type === "auto_retry_start")?.delayMs);
		}
		// Capped: 30000 ms of backoff becomes 150. Uncapped (default 60000): the backoff stays 400.
		expect(delays).toEqual([150, 400]);
	});

	test("retry.provider.maxRetryDelayMs: a server delay above the ceiling is refused with the delay and the ceiling", async ({
		llm,
		box,
	}) => {
		box.setSettings({
			retry: { enabled: false, provider: { maxRetries: 2, maxRetryDelayMs: 1000 } },
			harness: { autoResume: false },
		});
		llm.script(httpError(429, "E2E-PROVIDER-CEILING", 30), reply("NOT-REACHED"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("Server requested 30s retry delay (max: 1s)");
		expect(llm.turns()).toHaveLength(1);
	});

	test("retry.provider.maxRetryDelayMs: a server delay below the ceiling is waited out, then the request is resent", async ({
		llm,
		box,
	}) => {
		const at = arrivals(llm);
		box.setSettings({
			retry: { enabled: false, provider: { maxRetries: 2, maxRetryDelayMs: 5000 } },
			harness: { autoResume: false },
		});
		llm.script(httpError(429, "E2E-PROVIDER-BELOW", 1), reply("PROVIDER-RETRIED"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("PROVIDER-RETRIED");
		expect(at).toHaveLength(2);
		expect((at[1] ?? 0) - (at[0] ?? 0)).toBeGreaterThanOrEqual(1000);
	});
});

describe.concurrent("web.allowedDomains and web.blockedDomains", () => {
	/** Runs one web_fetch of `url` with NYCODE_OFFLINE off (the policy sits behind the offline gate) and returns its result. */
	async function fetchResult(
		llm: FakeLlm,
		box: Sandbox,
		web: Record<string, unknown>,
		url: string,
		env: Record<string, string> = {},
	): Promise<string> {
		// web_fetch is the tool under test: harness.headless.parity drops it from -p runs, so it is off here
		box.setSettings({ web, permissions: { allow: ["WebFetch"] }, harness: { headless: { parity: false } } });
		llm.script(toolCall("web_fetch", { url }), reply("FETCH-DONE"));
		const run = await runCli(box, ["--tools", "web_fetch", "-p", "go"], { env: { NYCODE_OFFLINE: "0", ...env } });
		expect(run.code, run.stderr).toBe(0);
		return lastResults(llm);
	}

	test("a blocked host and its subdomains are refused by the policy before any lookup; blocked wins over allowed", async ({
		llm,
		box,
	}) => {
		const web = { blockedDomains: ["blocked.invalid"], allowedDomains: ["blocked.invalid", "fine.invalid"] };
		expect(await fetchResult(llm, box, web, "https://sub.blocked.invalid/page")).toBe(
			'Blocked by web.blockedDomains policy: host "sub.blocked.invalid" is not allowed.',
		);
		// Contrast: an allowed host passes the policy and fails later, at name resolution (nothing resolves offline).
		const passed = await fetchResult(llm, box, web, "https://fine.invalid/page");
		expect(passed).not.toContain("policy");
		expect(passed).toContain("fine.invalid");
	});

	test("web.allowedDomains lets only the listed hosts (and subdomains) through; another host is named outside the list", async ({
		llm,
		box,
	}) => {
		const web = { allowedDomains: ["ok.invalid"] };
		expect(await fetchResult(llm, box, web, "https://other.invalid/page")).toBe(
			'Blocked by web.allowedDomains policy: host "other.invalid" is outside allowed domains (ok.invalid).',
		);
		expect(await fetchResult(llm, box, web, "https://deep.ok.invalid/page")).not.toContain("policy");
	});

	test("NYCODE_WEB_ALLOWED_DOMAINS intersects with the setting: each list that is set must allow the host", async ({
		llm,
		box,
	}) => {
		const web = { allowedDomains: ["ok.invalid", "env-no.invalid"] };
		const env = { NYCODE_WEB_ALLOWED_DOMAINS: "ok.invalid" };
		expect(await fetchResult(llm, box, web, "https://env-no.invalid/page", env)).toContain(
			'Blocked by web.allowedDomains policy: host "env-no.invalid"',
		);
		expect(await fetchResult(llm, box, web, "https://ok.invalid/page", env)).not.toContain("policy");
	});

	test("under NYCODE_OFFLINE=1 the offline answer comes first, distinct from the policy refusal", async ({
		llm,
		box,
	}) => {
		const result = await fetchResult(
			llm,
			box,
			{ blockedDomains: ["blocked.invalid"] },
			"https://blocked.invalid/page",
			{
				NYCODE_OFFLINE: "1",
			},
		);
		expect(result).toBe("web_fetch is off: NYCODE_OFFLINE is set.");
	});
});

describe.concurrent("shellPath and shellCommandPrefix", () => {
	const ECHO = 'echo "MERGE=[$GIT_MERGE_AUTOEDIT] FOO=[$FOO]"';
	const bash = (command: string) => toolCall("bash", { command });

	test("shellCommandPrefix replaces the default prefix: its variables are set, the default's are gone", async ({
		llm,
		box,
	}) => {
		box.setSettings({ ...ALLOW_MUTATIONS });
		const normal = await runTools(box, llm, [bash(ECHO)]);
		expect(normal.results.join("\n")).toContain("MERGE=[no] FOO=[]");

		box.setSettings({ ...ALLOW_MUTATIONS, shellCommandPrefix: "export FOO=from-prefix" });
		const custom = await runTools(box, llm, [bash(ECHO)]);
		expect(custom.results.join("\n")).toContain("MERGE=[] FOO=[from-prefix]");
	});

	test("shellPath runs every command through that shell, with the prefix in the command it receives", async ({
		llm,
		box,
	}) => {
		const log = join(box.root, "shell-args.log");
		const shell = box.write("bin/fakesh", `#!/bin/sh\nprintf '%s\\n' "$@" >> '${log}'\nexec /bin/sh "$@"\n`);
		chmodSync(shell, 0o755);
		box.setSettings({ ...ALLOW_MUTATIONS, shellPath: shell, shellCommandPrefix: "export FOO=via-fake-shell" });
		const { results } = await runTools(box, llm, [bash(ECHO)]);
		expect(results.join("\n")).toContain("MERGE=[] FOO=[via-fake-shell]");
		const received = readFileSync(log, "utf8");
		expect(received.split("\n")[0]).toBe("-c");
		expect(received).toContain("export FOO=via-fake-shell");
		expect(received).toContain(ECHO);
	});

	test("a shellPath that does not exist makes the bash call fail with the path named, and runs nothing", async ({
		llm,
		box,
	}) => {
		const missing = join(box.root, "bin", "no-such-shell");
		box.setSettings({ ...ALLOW_MUTATIONS, shellPath: missing });
		llm.script(bash("echo SHOULD-NOT-RUN"), reply("SHELL-FAILED"));
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const results = lastResults(llm);
		expect(results).toContain(`Custom shell path not found: ${missing}`);
		expect(results).not.toContain("SHOULD-NOT-RUN");
	});
});

/** A fake executable that appends its arguments (one line) to `<root>/<name>.log` and then runs `extra`. */
function fakeProgram(box: Sandbox, name: string, extra = ""): { path: string; log: string } {
	const log = join(box.root, `${name}.log`);
	const path = box.write(`bin/${name}`, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${log}'\n${extra}\nexit 0\n`);
	chmodSync(path, 0o755);
	return { path, log };
}

const logged = (log: string): string => (existsSync(log) ? readFileSync(log, "utf8") : "");

describe.concurrent("npmCommand", () => {
	// Offline mode refuses npm installs, so these runs turn it off; the command is a fake that never touches a network.
	const ONLINE = { NYCODE_OFFLINE: "0" };
	const FAKE_NPM = `[ "$1" = "--fake-flag" ] && shift
if [ "$1" = install ]; then
  while [ $# -gt 0 ]; do [ "$1" = --prefix ] && prefix="$2"; shift; done
  mkdir -p "$prefix/node_modules/e2e-pkg"
  echo '{"name":"e2e-pkg","version":"1.0.0"}' > "$prefix/node_modules/e2e-pkg/package.json"
fi`;

	test("npm: installs run through the configured command, its extra arguments first", async ({ box }) => {
		const npm = fakeProgram(box, "fake-npm", FAKE_NPM);
		box.setSettings({ npmCommand: [npm.path, "--fake-flag"] });
		const run = await runCli(box, ["install", "npm:e2e-pkg@1.0.0"], { env: ONLINE });
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Installed npm:e2e-pkg@1.0.0");
		expect(logged(npm.log)).toBe(
			`--fake-flag install e2e-pkg@1.0.0 --prefix ${join(box.agentDir, "npm")} --legacy-peer-deps --no-audit --no-fund --ignore-scripts\n`,
		);
		expect(existsSync(join(box.agentDir, "npm", "node_modules", "e2e-pkg", "package.json"))).toBe(true);
	});

	test("a wrapped package manager (`-- bun`) changes the install arguments the command gets", async ({ box }) => {
		const npm = fakeProgram(box, "fake-wrapper", FAKE_NPM.replace('"--fake-flag"', '"--"'));
		box.setSettings({ npmCommand: [npm.path, "--", "bun"] });
		await runCli(box, ["install", "npm:e2e-pkg@1.0.0"], { env: ONLINE });
		expect(logged(npm.log)).toContain("-- bun install e2e-pkg@1.0.0 --cwd ");
		expect(logged(npm.log)).toContain("--omit=peer");
		expect(logged(npm.log)).not.toContain("--legacy-peer-deps");
	});

	test("an empty first entry is refused before anything runs", async ({ box }) => {
		box.setSettings({ npmCommand: [""] });
		const run = await runCli(box, ["install", "npm:e2e-pkg@1.0.0"], { env: ONLINE });
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("Invalid npmCommand: first array entry must be a non-empty command");
	});
});

describe.concurrent("selfUpdateCommand", () => {
	/** An HTTPS server for api.github.com (a throwaway certificate made with openssl) reached through a CONNECT proxy,
	 * so `nycode update self` finds the "latest release" without leaving the machine. */
	async function releaseServer(box: Sandbox, version: string) {
		const key = join(box.root, "gh-key.pem");
		const cert = join(box.root, "gh-cert.pem");
		execFileSync(
			"openssl",
			[
				"req",
				"-x509",
				"-newkey",
				"ec",
				"-pkeyopt",
				"ec_paramgen_curve:prime256v1",
				"-nodes",
				"-keyout",
				key,
				"-out",
				cert,
			].concat(["-days", "2", "-subj", "/CN=api.github.com", "-addext", "subjectAltName=DNS:api.github.com"]),
			{ stdio: "ignore", env: { PATH: SAFE_PATH } },
		);
		const asked: string[] = [];
		const https = createHttpsServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
			asked.push(`${req.url}`);
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify({ tag_name: `v${version}` }));
		});
		await new Promise<void>((resolve) => https.listen(0, "127.0.0.1", resolve));
		const port = (https.address() as AddressInfo).port;
		const sockets = new Set<Socket>();
		const proxy = createServer();
		proxy.on("connect", (_req, client: Socket, head) => {
			const upstream = connect(port, "127.0.0.1", () => {
				client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
				upstream.write(head);
				upstream.pipe(client);
				client.pipe(upstream);
			});
			sockets.add(client).add(upstream);
			upstream.on("error", () => client.destroy());
			client.on("error", () => upstream.destroy());
		});
		await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
		return {
			asked,
			env: {
				NYCODE_OFFLINE: "0",
				HTTPS_PROXY: `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`,
				NODE_EXTRA_CA_CERTS: cert,
			},
			close: () => {
				for (const socket of sockets) socket.destroy();
				https.closeAllConnections();
				https.close();
				proxy.close();
			},
		};
	}

	test("a newer release runs the configured command with the placeholders filled; NYCODE_SELF_UPDATE_COMMAND wins", async ({
		box,
	}) => {
		const release = await releaseServer(box, "99.1.0");
		try {
			const configured = fakeProgram(box, "fake-updater");
			box.setSettings({ selfUpdateCommand: [configured.path, "{installSpec}", "{version}", "{packageName}"] });
			const first = await runCli(box, ["update", "self"], { env: release.env });
			expect(first.code, first.stderr).toBe(0);
			expect(release.asked).toEqual(["/repos/marcioazam/Nycode/releases/latest"]);
			expect(first.stdout).toContain("Updating nycode with");
			expect(logged(configured.log)).toBe("@nycode/coding-agent@99.1.0 99.1.0 @nycode/coding-agent\n");

			const fromEnv = fakeProgram(box, "env-updater");
			const second = await runCli(box, ["update", "self"], {
				env: { ...release.env, NYCODE_SELF_UPDATE_COMMAND: `${fromEnv.path} env-says-{version}` },
			});
			expect(second.code, second.stderr).toBe(0);
			expect(logged(fromEnv.log)).toBe("env-says-99.1.0\n");
			expect(logged(configured.log).split("\n").filter(Boolean)).toHaveLength(1); // the setting was not run again
		} finally {
			release.close();
		}
	});

	test("a release that is not newer says so and runs nothing", async ({ box }) => {
		const release = await releaseServer(box, "0.0.1");
		try {
			const configured = fakeProgram(box, "fake-updater");
			box.setSettings({ selfUpdateCommand: [configured.path, "{version}"] });
			const run = await runCli(box, ["update", "self"], { env: release.env });
			expect(run.code, run.stderr).toBe(0);
			expect(run.stdout).toContain("is already up to date");
			expect(logged(configured.log)).toBe("");
		} finally {
			release.close();
		}
	});
});

/** Body of the first agent request of one more `-p` run with `args` (the run's single turn is the newest one). */
async function firstBody(llm: FakeLlm, box: Sandbox, args: string[] = []): Promise<Record<string, unknown>> {
	llm.script(reply("OK"));
	const run = await runCli(box, [...args, "-p", "ping"]);
	expect(run.code, run.stderr).toBe(0);
	const turn = llm.turns().at(-1);
	if (!turn) throw new Error("the model got no request");
	return turn.body;
}

const ANTHROPIC = ["--model", "fakeant/a1"];
const budgetOf = (body: Record<string, unknown>): unknown =>
	(body.thinking as { budget_tokens?: number }).budget_tokens;

describe.concurrent("modelThinkingLevels and thinkingBudgets", () => {
	test("modelThinkingLevels sets the startup level of that exact model; another model's key and --thinking leave it alone or override it", async ({
		llm,
		box,
	}) => {
		box.setSettings({ modelThinkingLevels: { "fake/m1": "high" } });
		expect((await firstBody(llm, box)).reasoning_effort).toBe("high");

		box.setSettings({ modelThinkingLevels: { "fake/m2": "high" } });
		expect((await firstBody(llm, box)).reasoning_effort).toBe("medium"); // contrast: no entry for fake/m1

		box.setSettings({ modelThinkingLevels: { "fake/m1": "high" } });
		expect((await firstBody(llm, box, ["--thinking", "low"])).reasoning_effort).toBe("low"); // the flag wins

		box.setSettings({ modelThinkingLevels: { "fake/m1": "off" } });
		expect((await firstBody(llm, box)).reasoning_effort).toBeUndefined();
	});

	test("thinkingBudgets replaces the token budget of a level over Anthropic; a level without an entry keeps the built-in budget", async ({
		llm,
		box,
	}) => {
		expect(budgetOf(await firstBody(llm, box, [...ANTHROPIC, "--thinking", "low"]))).toBe(2048); // built-in
		box.setSettings({ thinkingBudgets: { low: 1500, medium: 2222, high: 3000 } });
		expect(budgetOf(await firstBody(llm, box, [...ANTHROPIC, "--thinking", "low"]))).toBe(1500);
		expect(budgetOf(await firstBody(llm, box, [...ANTHROPIC, "--thinking", "high"]))).toBe(3000);
		expect(budgetOf(await firstBody(llm, box, ANTHROPIC))).toBe(2222); // the default level is medium
		box.setSettings({ thinkingBudgets: { high: 3000 } });
		expect(budgetOf(await firstBody(llm, box, [...ANTHROPIC, "--thinking", "low"]))).toBe(2048);
	});
});

describe.concurrent("enabledModels", () => {
	/** The model ids cycle_model visits, starting from the startup model. */
	async function cycle(box: Sandbox, steps: number): Promise<{ order: string[]; available: number }> {
		const rpc = startRpc(box);
		try {
			const order: string[] = [];
			for (let i = 0; i < steps; i++) {
				const response = await rpc.request({ type: "cycle_model" });
				const model = (response.data as { model: { provider: string; id: string } }).model;
				order.push(`${model.provider}/${model.id}`);
			}
			const models = await rpc.request({ type: "get_available_models" });
			return { order, available: (models.data as { models: unknown[] }).models.length };
		} finally {
			await rpc.close();
		}
	}

	test("enabledModels limits cycle_model to the listed patterns while every model stays available", async ({
		box,
	}) => {
		box.setSettings({ enabledModels: ["fake/m1", "fake/m2"] });
		const scoped = await cycle(box, 4);
		expect(scoped.order).toEqual(["fake/m2", "fake/m1", "fake/m2", "fake/m1"]);
		expect(scoped.available).toBe(5);

		box.setSettings({ enabledModels: ["fake/m*"] });
		expect((await cycle(box, 3)).order).toEqual(["fake/m2", "fake/mcost", "fake/m1"]);
	});

	test("without the setting cycle_model visits every available model", async ({ box }) => {
		const all = await cycle(box, 5);
		expect(all.order).toEqual(["fake/m2", "fake/mcost", "fake/tiny", "fakeant/a1", "fake/m1"]);
	});
});

describe.concurrent("defaultTools", () => {
	const BUILTINS = ["read", "bash", "edit", "write", "grep", "find", "ls", "codemode"];
	/** The built-in tool names offered in the first request (extension tools are ignored; a request with no active tool
	 * has no `tools` field, read as an empty list). */
	const offered = (body: Record<string, unknown>): string[] =>
		((body.tools ?? []) as { function: { name: string } }[])
			.map((tool) => tool.function.name)
			.filter((name) => BUILTINS.includes(name));

	test.for([
		{
			name: "none set: read, bash, edit, write",
			defaultTools: undefined,
			expected: ["read", "bash", "edit", "write"],
		},
		{ name: "plain names replace the defaults", defaultTools: ["read"], expected: ["read"] },
		{
			name: "+name adds to the defaults",
			defaultTools: ["+grep", "+find"],
			expected: ["read", "bash", "edit", "write", "grep", "find"],
		},
		{ name: "-name removes from the defaults", defaultTools: ["-bash"], expected: ["read", "edit", "write"] },
		{
			name: "+codemode enables an extension tool registered inactive",
			defaultTools: ["+codemode"],
			expected: ["read", "bash", "edit", "write", "codemode"],
		},
		{ name: "an empty list disables every built-in tool", defaultTools: [], expected: [] },
	])("$name", async ({ defaultTools, expected }, { llm, box }) => {
		if (defaultTools) box.setSettings({ defaultTools });
		expect(offered(await firstBody(llm, box))).toEqual(expected);
	});

	test("--tools overrides the setting for one run", async ({ llm, box }) => {
		box.setSettings({ defaultTools: ["read"] });
		expect(offered(await firstBody(llm, box, ["--tools", "bash"]))).toEqual(["bash"]);
	});
});

describe.concurrent("codemode.inlineBudget", () => {
	/** The `###` headings of the codemode description: the tools it declares inline. */
	async function inlineTools(llm: FakeLlm, box: Sandbox, codemode: Record<string, unknown>): Promise<string[]> {
		box.setSettings({ codemode: { mode: "only", ...codemode } });
		const body = await firstBody(llm, box, ["--tools", "read,bash,write,codemode"]);
		const tool = (body.tools as { function: { name: string; description: string } }[]).find(
			(candidate) => candidate.function.name === "codemode",
		);
		return [...(tool?.function.description.matchAll(/^### `(\w+)`/gm) ?? [])].map((match) => match[1] ?? "");
	}

	test("the budget decides how many tool declarations the description holds: all by default, none at 0, the cheapest that fit in between", async ({
		llm,
		box,
	}) => {
		expect(await inlineTools(llm, box, {})).toEqual(["read", "bash", "write"]);
		expect(await inlineTools(llm, box, { inlineBudget: 0 })).toEqual([]);
		expect(await inlineTools(llm, box, { inlineBudget: 150 })).toEqual(["write"]);
	});

	test("a negative budget is ignored and the default applies", async ({ llm, box }) => {
		expect(await inlineTools(llm, box, { inlineBudget: -5 })).toEqual(["read", "bash", "write"]);
	});
});

describe.concurrent("compaction.modelOverrides", () => {
	/** Three prompts against fake/tiny (window 4000, default threshold 3500) whose replies report 2500 prompt tokens. */
	async function compactions(llm: FakeLlm, box: Sandbox, modelOverrides: Record<string, unknown>) {
		box.setSettings({
			defaultModel: "tiny",
			compaction: { reserveTokens: 500, keepRecentTokens: 50, modelOverrides },
		});
		answerSummaries(llm, reply(SCRIPTED_SUMMARY));
		llm.script(withUsage(reply("A1"), 2500), withUsage(reply("B1"), 2500), reply("C1"));
		const run = await runCli(box, ["--mode", "json", "-p", "alpha", "beta", "gamma", ...sessionDirArgs(box)], {
			env: { NYCODE_COMPACT_CACHE_REUSE: "0" },
		});
		expect(run.code, run.stderr).toBe(0);
		return compactionEvents(jsonLines(run.stdout)).filter((event) => event.type === "compaction_start");
	}

	test("a maxContextTokens for the exact provider/model lowers the trigger below the default threshold", async ({
		llm,
		box,
	}) => {
		const started = await compactions(llm, box, { "fake/tiny": { maxContextTokens: 2000 } });
		// The absolute-limit rule announces itself as a "manual" compaction (the settled-session safety net).
		expect(started.length).toBeGreaterThan(0);
	});

	test("contrast: 2500 tokens stay under the default threshold, and an entry for another model changes nothing", async ({
		llm,
		box,
	}) => {
		expect(await compactions(llm, box, {})).toEqual([]);
		expect(await compactions(llm, box, { "fake/m1": { maxContextTokens: 2000 } })).toEqual([]);
	});
});
