// Isolated filesystem for one E2E scenario: a short /tmp root (sockets need short paths) with a throwaway HOME, the
// agent dir under it (models.json pointing at the fake provider, settings.json), a work dir and a session dir. The
// CLI gets an allowlisted environment: nothing from the caller (keys, NYCODE_*, XDG, TMUX, proxies) passes through.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { FakeLlm } from "./fake-llm.ts";

export interface Sandbox {
	readonly root: string;
	readonly home: string;
	/** `<home>/.nycode/agent`, the default agent dir the CLI resolves from HOME. */
	readonly agentDir: string;
	readonly work: string;
	readonly sessions: string;
	/** The allowlisted environment for the CLI and the tools it runs. */
	env(extra?: Record<string, string>): Record<string, string>;
	/** Writes a file under the work dir (parents created) and returns its absolute path. */
	write(relative: string, content: string): string;
	/** Writes a file under the agent dir (parents created) and returns its absolute path. */
	writeAgent(relative: string, content: string): string;
	/** Runs git in the work dir with the sandbox's identity and config. */
	git(...args: string[]): string;
	/** Rewrites settings.json as the defaults, then the creation-time settings, then `patch` (shallow merge). */
	setSettings(patch: Record<string, unknown>): void;
	cleanup(): void;
}

export interface SandboxOptions {
	/** Points the `fake` (OpenAI) and `fakeant` (Anthropic) providers at this server. */
	llm?: FakeLlm;
	/** Merged over the defaults (fake/m1 as the startup model, quiet startup). */
	settings?: Record<string, unknown>;
	/** Creates a git repository with one commit in the work dir. */
	git?: boolean;
	/** Extra models.json providers, merged over the fake ones. */
	providers?: Record<string, unknown>;
}

/** Node's own directory first, so `node` resolves for hooks and tools without the caller's PATH. */
export const SAFE_PATH = `${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`;

/** fake/m1 at startup, no startup banner. */
const DEFAULT_SETTINGS = { defaultProvider: "fake", defaultModel: "m1", quietStartup: true };

/** Settings that make a provider failure end the run: no core retry, no auto-resume (harness.autoResume). */
export const NO_RECOVERY = { retry: { enabled: false }, harness: { autoResume: false } };

const live = new Set<string>();

const PAUSE = new Int32Array(new SharedArrayBuffer(4));

/** The file in each root that names the worker that created it, read by `sweepStaleSandboxes`. */
const OWNER = "owner";

/** Whether `pid` runs; EPERM is another user's live process. */
function pidAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

/**
 * Pids of the live processes started with this HOME: the CLI, the tmux server and what they spawned (tools, MCP
 * servers, subagents), since all inherit the allowlisted environment. A zombie has an empty environ and no longer writes.
 */
function sandboxPids(home: string): number[] {
	const entry = `\0HOME=${home}\0`;
	const pids: number[] = [];
	for (const name of readdirSync("/proc")) {
		const pid = Number(name);
		if (!Number.isInteger(pid) || pid === process.pid) continue;
		try {
			if (`\0${readFileSync(`/proc/${name}/environ`, "latin1")}`.includes(entry)) pids.push(pid);
		} catch {
			// Exited meanwhile, or another user's process.
		}
	}
	return pids;
}

/**
 * SIGKILLs every process of the sandbox and waits until none is left. Without it a CLI still shutting down (a TUI
 * whose tmux server was killed records `terminal_lost` in crashes.json) recreated the root after the rm.
 */
function reap(home: string): void {
	// /proc is Linux-only; elsewhere a straggler only leaks a directory.
	if (process.platform !== "linux") return;
	const deadline = Date.now() + 10_000;
	for (let pids = sandboxPids(home); pids.length > 0; pids = sandboxPids(home)) {
		if (Date.now() > deadline) throw new Error(`E2E sandbox processes outlived SIGKILL: ${pids.join(" ")}`);
		for (const pid of pids) {
			try {
				process.kill(pid, "SIGKILL");
			} catch {
				// Already gone.
			}
		}
		Atomics.wait(PAUSE, 0, 0, 20); // condition wait: the loop ends once no process is left
	}
}

/**
 * Removes what runs that died without cleanup left behind: a worker killed by SIGKILL (an interrupted run) runs no
 * exit handler, so its root, its tmux server and the CLI under it outlived it. A root whose owner process is gone has
 * its processes killed, then is deleted. A root with a live owner, or with none yet (still being created, or the live
 * lane's `nye2e-live-` dirs), stays. Runs once when a worker loads this module.
 */
export function sweepStaleSandboxes(): void {
	for (const name of readdirSync("/tmp")) {
		if (!name.startsWith("nye2e-")) continue;
		const root = join("/tmp", name);
		let owner: number;
		try {
			owner = Number(readFileSync(join(root, OWNER), "utf8"));
		} catch {
			continue;
		}
		if (!Number.isInteger(owner) || owner <= 0 || pidAlive(owner)) continue;
		try {
			reap(join(root, "h"));
			rmSync(root, { recursive: true, force: true });
		} catch {
			// Another run's leftover that cannot be removed now must not fail this run; the next sweep retries it.
		}
	}
}

sweepStaleSandboxes();

/** A fresh `/tmp/nye2e-*` root that names this process as its owner, so the sweep removes it once the process died. */
export function ownedRoot(): string {
	const root = mkdtempSync(join("/tmp", "nye2e-"));
	writeFileSync(join(root, OWNER), String(process.pid));
	return root;
}

/**
 * The variable through which `test/e2e/global-setup.ts` hands this run's Node compile cache to the workers; every CLI
 * gets it as NODE_COMPILE_CACHE. The cache is outside every sandbox root, so a CLI that flushes it at exit cannot race
 * a sandbox's removal (why native-cli-e2e, whose TMPDIR is its test root, turns the cache off). Without the variable
 * (a run without the global setup) the CLIs run with the cache off.
 */
export const COMPILE_CACHE_ENV = "NYE2E_COMPILE_CACHE";
const compileCache = process.env[COMPILE_CACHE_ENV];

process.on("exit", () => {
	for (const root of live) {
		try {
			reap(join(root, "h"));
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	}
});

const fakeModel = (id: string, extra: Record<string, unknown> = {}) => ({
	id,
	name: `Fake ${id}`,
	input: ["text", "image"],
	contextWindow: 64_000,
	maxTokens: 4096,
	...extra,
});

/** models.json for a fake server: fake/m1 and fake/m2 (OpenAI), fakeant/a1 (Anthropic), fake/mcost (priced). */
export function fakeProviders(llm: FakeLlm): Record<string, unknown> {
	const cost = { input: 1000, output: 2000, cacheRead: 0, cacheWrite: 0 };
	return {
		fake: {
			baseUrl: `${llm.url}/v1`,
			api: "openai-completions",
			apiKey: "fake-key",
			models: [
				fakeModel("m1", { reasoning: true }),
				fakeModel("m2"),
				fakeModel("mcost", { cost }),
				fakeModel("tiny", { contextWindow: 4000, maxTokens: 512 }),
			],
		},
		fakeant: {
			baseUrl: llm.url,
			api: "anthropic-messages",
			apiKey: "fake-key",
			models: [fakeModel("a1", { reasoning: true })],
		},
	};
}

export function createSandbox(options: SandboxOptions = {}): Sandbox {
	const root = ownedRoot();
	live.add(root);
	const home = join(root, "h");
	const agentDir = join(home, ".nycode", "agent");
	const work = join(root, "w");
	const sessions = join(root, "s");
	for (const dir of [agentDir, work, sessions]) mkdirSync(dir, { recursive: true });
	writeFileSync(
		join(home, ".gitconfig"),
		"[user]\n\tname = E2E\n\temail = e2e@example.invalid\n[init]\n\tdefaultBranch = main\n",
	);

	const env = (extra: Record<string, string> = {}): Record<string, string> => ({
		PATH: SAFE_PATH,
		HOME: home,
		TMPDIR: "/tmp",
		LANG: "C.UTF-8",
		TZ: "UTC",
		TERM: "xterm-256color",
		NYCODE_OFFLINE: "1",
		NYCODE_NO_LOCAL_LLM: "1",
		// The tests' MCP servers are Node scripts, which take over the default 15 s to start on a loaded machine.
		NYCODE_MCP_STARTUP_TIMEOUT_MS: "60000",
		// The verification reminder (on by default) adds a model request to a long headless turn; scenarios count requests.
		// extensions-gates.e2e.test.ts turns it on with NYCODE_VERIFY_REMINDER=1.
		NYCODE_VERIFY_REMINDER: "0",
		// The same for the check of a typed result, which comes after a scripted `echo … > file`: T83 turns it on.
		NYCODE_TYPED_RESULT_CHECK: "0",
		// Empty display variables keep wl-copy and xclip away from the real clipboard.
		WAYLAND_DISPLAY: "",
		DISPLAY: "",
		...(compileCache ? { NODE_COMPILE_CACHE: compileCache } : { NODE_DISABLE_COMPILE_CACHE: "1" }),
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_CONFIG_GLOBAL: join(home, ".gitconfig"),
		GIT_TERMINAL_PROMPT: "0",
		...extra,
	});

	const writeUnder = (base: string, relative: string, content: string): string => {
		const path = join(base, relative);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, content);
		return path;
	};

	const sandbox: Sandbox = {
		root,
		home,
		agentDir,
		work,
		sessions,
		env,
		write: (relative, content) => writeUnder(work, relative, content),
		writeAgent: (relative, content) => writeUnder(agentDir, relative, content),
		git: (...args) => execFileSync("git", args, { cwd: work, env: env(), encoding: "utf8" }),
		setSettings: (patch) => {
			const settings = { ...DEFAULT_SETTINGS, ...options.settings, ...patch };
			sandbox.writeAgent("settings.json", `${JSON.stringify(settings, null, 2)}\n`);
		},
		cleanup: () => {
			live.delete(root);
			reap(home);
			rmSync(root, { recursive: true, force: true });
		},
	};

	const providers = { ...(options.llm ? fakeProviders(options.llm) : {}), ...options.providers };
	if (Object.keys(providers).length > 0) {
		sandbox.writeAgent("models.json", `${JSON.stringify({ providers }, null, 2)}\n`);
	}
	sandbox.setSettings({});
	if (options.git) {
		sandbox.write("README.md", "# e2e fixture\n");
		sandbox.git("init", "-q");
		sandbox.git("add", "README.md");
		sandbox.git("commit", "-q", "-m", "fixture");
	}
	return sandbox;
}
