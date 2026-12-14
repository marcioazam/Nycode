// Shared by the SDK, install and standalone-binary scenarios: run any executable under the sandbox's environment.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type CliResult, jsonLines } from "../support/cli.ts";
import { SAFE_PATH, type Sandbox } from "../support/sandbox.ts";

export interface RunProcessOptions {
	cwd?: string;
	env?: Record<string, string>;
	timeoutMs?: number;
}

/** Runs `command` to completion with the sandbox's allowlisted env (stdin closed); rejects on timeout with the tails. */
export function runProcess(
	sandbox: Sandbox,
	command: string,
	args: string[],
	options: RunProcessOptions = {},
): Promise<CliResult> {
	const started = Date.now();
	const child = spawn(command, args, {
		cwd: options.cwd ?? sandbox.work,
		env: sandbox.env(options.env),
		stdio: ["ignore", "pipe", "pipe"],
	});
	let stdout = "";
	let stderr = "";
	child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
		stdout += chunk;
	});
	child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
		stderr += chunk;
	});
	const timeoutMs = options.timeoutMs ?? 60_000;
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			child.kill("SIGKILL");
			reject(
				new Error(
					`${command} timed out after ${timeoutMs} ms: ${args.join(" ")}\n--- stdout\n${stdout.slice(-2000)}\n--- stderr\n${stderr.slice(-2000)}`,
				),
			);
		}, timeoutMs);
		child.on("error", (error) => {
			clearTimeout(timer);
			reject(error);
		});
		child.on("close", (code, signal) => {
			clearTimeout(timer);
			resolve({ code, signal, stdout, stderr, ms: Date.now() - started });
		});
	});
}

/** The records of a runner whose stdout is JSONL (sdk-runner.mjs), with `kind` as the discriminator. */
export function runnerRecords(run: CliResult): Record<string, unknown>[] {
	return jsonLines(run.stdout);
}

/** `<root>/packages/coding-agent`, the package under test. */
export const PACKAGE_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const REPO_ROOT = join(PACKAGE_ROOT, "..", "..");
export const CODING_AGENT_VERSION: string = JSON.parse(
	readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8"),
).version;

/**
 * npm's cache, which holds every install-lock dependency so `npm install --offline` works. vitest points HOME at a
 * throwaway directory, so the account's home (not $HOME) is where the default cache lives. Never skips: a missing
 * cache fails the install with npm's own ENOTCACHED.
 */
export function npmCacheDir(): string {
	return process.env.npm_config_cache ?? join(userInfo().homedir, ".npm");
}

/**
 * Packs the workspace packages and installs @nycode/coding-agent from the tarballs into `<root>/consumer` (offline,
 * lock-pinned), then runs the repository's package smoke tests. Nothing is written under the repository.
 */
export async function installFromTarballs(box: Sandbox, root: string): Promise<{ consumer: string; run: CliResult }> {
	const run = await runProcess(
		box,
		process.execPath,
		[fileURLToPath(new URL("./package-install.mjs", import.meta.url)), root],
		{
			env: {
				npm_config_cache: npmCacheDir(),
				npm_config_offline: "true",
				npm_config_logs_dir: join(root, "npm-logs"),
				npm_config_update_notifier: "false",
			},
			timeoutMs: 280_000,
		},
	);
	return { consumer: join(root, "consumer"), run };
}

/** The arguments of the `bun build` segment of `build:binary` (flags, externals and entrypoints, before `--outfile`),
 * read from package.json so a new entrypoint (the lazily loaded `./dist/bun/cli-main.js`, #595) cannot drift from
 * the suite's copy. */
function binaryBuildArgs(): string[] {
	const pkg: { scripts?: Record<string, string> } = JSON.parse(
		readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8"),
	);
	const segment = /\bbun build (.+?) --outfile\b/.exec(pkg.scripts?.["build:binary"] ?? "")?.[1];
	const args = segment?.split(/\s+/) ?? [];
	if (!args.some((arg) => /^\.\/(dist|src)\//.test(arg)))
		throw new Error(
			"package.json build:binary has no `bun build ... --outfile` segment with ./dist or ./src entrypoints",
		);
	return args;
}

/** `bun build --compile` as `build:binary` runs it, minus `npm run build` (it would rewrite the shared dist/bundle),
 * into `<outDir>`, then the assets `copy-binary-assets` puts next to the binary. Bun comes from PATH. */
export async function compileBinary(box: Sandbox, outDir: string): Promise<string> {
	const compile = await runProcess(box, "bun", ["build", ...binaryBuildArgs(), "--outfile", join(outDir, "nycode")], {
		cwd: PACKAGE_ROOT,
		env: { PATH: process.env.PATH ?? SAFE_PATH },
		timeoutMs: 280_000,
	});
	if (compile.code !== 0)
		throw new Error(`bun build --compile failed (${compile.code})\n${compile.stderr}\n${compile.stdout}`);
	const photon = join(REPO_ROOT, "node_modules/@silvia-odwyer/photon-node/photon_rs_bg.wasm");
	const copies: Array<[string[], string]> = [
		[["package.json", "README.md", "CHANGELOG.md", "docs", "examples", photon], outDir],
		[["src/modes/interactive/theme/*.json"], join(outDir, "theme")],
		[["src/modes/interactive/assets/*.png"], join(outDir, "assets")],
		[["src/core/export-html/template.html"], join(outDir, "export-html")],
		[["src/core/export-html/styles/*.css"], join(outDir, "export-html/styles")],
		[["src/core/export-html/scripts/*.js"], join(outDir, "export-html/scripts")],
		[["src/core/export-html/vendor/*.js"], join(outDir, "export-html/vendor")],
		[["src/extensions/_shared/builtin-styles/*.md"], join(outDir, "builtin-styles")],
		[["src/extensions/subagent/agents/*.md"], join(outDir, "builtin-agents")],
		[["src/extensions/antigravity-acp/assets/*"], join(outDir, "antigravity-acp")],
	];
	for (const [sources, destination] of copies) {
		const copy = await runProcess(
			box,
			process.execPath,
			[join(REPO_ROOT, "scripts/package-files.mjs"), "copy", ...sources, destination],
			{ cwd: PACKAGE_ROOT },
		);
		if (copy.code !== 0) throw new Error(`copy ${sources.join(" ")} failed\n${copy.stderr}`);
	}
	return join(outDir, "nycode");
}
