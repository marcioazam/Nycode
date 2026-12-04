// Opt-in, global-only, fail-closed OS sandbox wrapper for shell spawns (bwrap on Linux, sandbox-exec on macOS).
// Orthogonal to permission bypass: when enabled, wraps bash, run and monitor spawns uniformly without silent fallback.
import { accessSync, constants, existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, resolve } from "node:path";
import type { Settings } from "../settings-schema.ts";
import { AGENT_DIR_SECRET_FILES, READ_DENY_DIR_NAMES, READ_DENY_FILE_NAMES } from "./guard/rules/read.ts";

export const SANDBOX_ENV_VAR = "NYCODE_SANDBOX";
export const VALID_SANDBOX_MODES = ["off", "read-only", "workspace-write"] as const;
export type SandboxMode = (typeof VALID_SANDBOX_MODES)[number];

export type SandboxResolution = { kind: "valid"; mode: SandboxMode } | { kind: "invalid"; raw: string };

export interface SandboxedCommand {
	command: string;
	args: string[];
	mode: SandboxMode;
}

export interface SandboxRuntimeDeps {
	platform?: NodeJS.Platform;
	env?: Readonly<Record<string, string | undefined>>;
	home?: string;
	tempDir?: string;
	findExecutable?: (name: string) => string | undefined;
	pathExists?: (p: string) => boolean;
	isDirectory?: (p: string) => boolean;
	isRegularFile?: (p: string) => boolean;
	realPath?: (p: string) => string;
	readText?: (p: string) => string | undefined;
	readDir?: (p: string) => string[];
}

export function isValidSandboxMode(value: string): value is SandboxMode {
	return (VALID_SANDBOX_MODES as readonly string[]).includes(value);
}

/**
 * Resolve sandbox mode from CLI flag, NYCODE_SANDBOX env var, and global settings.json only.
 * Fail-closed: an unrecognized env or global setting value returns `{ kind: "invalid" }` rather than downgrading to "off".
 */
export function resolveSandboxMode(input: {
	flag?: SandboxMode;
	env: Readonly<Record<string, string | undefined>>;
	globalSettings?: Settings;
}): SandboxResolution {
	if (input.flag !== undefined) return { kind: "valid", mode: input.flag };
	const envRaw = input.env[SANDBOX_ENV_VAR];
	if (envRaw !== undefined) {
		const trimmed = envRaw.trim().toLowerCase();
		if (isValidSandboxMode(trimmed)) return { kind: "valid", mode: trimmed };
		return { kind: "invalid", raw: envRaw };
	}
	const settingRaw: unknown = input.globalSettings?.permissions?.sandbox;
	if (settingRaw !== undefined) {
		if (typeof settingRaw === "string") {
			const trimmed = settingRaw.trim().toLowerCase();
			if (isValidSandboxMode(trimmed)) return { kind: "valid", mode: trimmed };
		}
		return { kind: "invalid", raw: typeof settingRaw === "string" ? settingRaw : JSON.stringify(settingRaw) };
	}
	return { kind: "valid", mode: "off" };
}

/** Persist the resolved sandbox mode (or invalid marker for fail-closed checks) for this process and child subagents. */
export function setSandboxState(resolution: SandboxResolution): void {
	process.env[SANDBOX_ENV_VAR] = resolution.kind === "valid" ? resolution.mode : resolution.raw;
}

/** Current sandbox resolution from process environment (propagated from main.ts startup). */
export function getSandboxState(env: Readonly<Record<string, string | undefined>> = process.env): SandboxResolution {
	return resolveSandboxMode({ env });
}

function defaultFindExecutable(name: string, env: Readonly<Record<string, string | undefined>>): string | undefined {
	if (isAbsolute(name)) {
		try {
			accessSync(name, constants.X_OK);
			return name;
		} catch {
			return undefined;
		}
	}
	const pathValue = env.PATH ?? "";
	for (const dir of pathValue.split(delimiter)) {
		if (!dir) continue;
		const candidate = join(dir, name);
		try {
			accessSync(candidate, constants.X_OK);
			return candidate;
		} catch {
			// continue scanning PATH
		}
	}
	return undefined;
}

function defaultRealPath(p: string): string {
	try {
		return realpathSync(p);
	} catch {
		return resolve(p);
	}
}

function defaultIsDirectory(p: string): boolean {
	try {
		return lstatSync(p).isDirectory();
	} catch {
		return false;
	}
}

function defaultIsRegularFile(p: string): boolean {
	try {
		return lstatSync(p).isFile();
	} catch {
		return false;
	}
}

function defaultReadText(p: string): string | undefined {
	try {
		return readFileSync(p, "utf-8");
	} catch {
		return undefined;
	}
}

function defaultReadDir(p: string): string[] {
	try {
		return readdirSync(p);
	} catch {
		return [];
	}
}

function isSelfOrAncestor(candidate: string, target: string): boolean {
	const c = candidate.replace(/\/+$/, "") || "/";
	const t = target.replace(/\/+$/, "") || "/";
	return c === "/" || c === t || t.startsWith(`${c}/`);
}

/**
 * Discover validated worktree gitdir and git-common-dir when `cwd` is inside a genuine linked git worktree.
 * Rejects untrusted/forged `.git` files pointing at `/`, `$HOME`, ancestors of `cwd`/`$HOME`, or directories
 * lacking bidirectional worktree metadata (`HEAD` + `gitdir` pointing back to this `.git` file).
 */
export function discoverGitWorktreeWritableDirs(
	cwd: string,
	deps: {
		pathExists: (p: string) => boolean;
		isDirectory: (p: string) => boolean;
		isRegularFile?: (p: string) => boolean;
		readText: (p: string) => string | undefined;
		realPath: (p: string) => string;
		home?: string;
	},
): string[] {
	const extra = new Set<string>();
	const safeReal = (p: string): string => {
		try {
			return deps.realPath(p);
		} catch {
			return resolve(p);
		}
	};
	const isRegularFile = deps.isRegularFile ?? defaultIsRegularFile;
	const resolvedCwd = safeReal(resolve(cwd));
	const resolvedHome = safeReal(resolve(deps.home ?? homedir()));
	const safeExternalDir = (candidate: string): boolean =>
		deps.isDirectory(candidate) &&
		!isSelfOrAncestor(candidate, resolvedHome) &&
		!isSelfOrAncestor(candidate, resolvedCwd);

	let dir = resolve(cwd);
	for (let depth = 0; depth < 64; depth++) {
		const dotGit = join(dir, ".git");
		if (deps.pathExists(dotGit)) {
			// Reject directories AND symlinks on `.git` (lstatSync().isFile() is false for symlinks).
			if (isRegularFile(dotGit)) {
				const expectedDotGit = join(safeReal(dir), ".git");
				const content = deps.readText(dotGit);
				const match = content?.match(/^\s*gitdir:\s*(.+?)\s*$/m);
				if (match) {
					const gitDir = resolve(dir, match[1]);
					const realGitDir = safeReal(gitDir);
					const backRefPath = join(realGitDir, "gitdir");
					const commonRefPath = join(realGitDir, "commondir");
					const backRef = isRegularFile(backRefPath) ? deps.readText(backRefPath)?.trim() : undefined;
					const commonRaw = isRegularFile(commonRefPath) ? deps.readText(commonRefPath)?.trim() : undefined;
					const validBackLink =
						Boolean(backRef) &&
						deps.pathExists(join(realGitDir, "HEAD")) &&
						safeReal(resolve(realGitDir, backRef!)) === expectedDotGit;
					if (safeExternalDir(realGitDir) && validBackLink && commonRaw) {
						const realCommonDir = safeReal(resolve(realGitDir, commonRaw));
						const worktreesDir = dirname(realGitDir);
						const structuralParentMatch =
							basename(worktreesDir) === "worktrees" &&
							safeReal(dirname(worktreesDir)) === realCommonDir &&
							realGitDir === join(realCommonDir, "worktrees", basename(realGitDir));
						if (
							structuralParentMatch &&
							safeExternalDir(realCommonDir) &&
							deps.pathExists(join(realCommonDir, "HEAD")) &&
							deps.isDirectory(join(realCommonDir, "objects"))
						) {
							extra.add(realGitDir);
							extra.add(realCommonDir);
						}
					}
				}
			}
			break;
		}
		const parent = dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}
	return [...extra];
}

function collectSecretMasks(
	home: string,
	env: Readonly<Record<string, string | undefined>>,
	realPath: (p: string) => string,
	readDir: (p: string) => string[],
): { dirs: string[]; files: string[] } {
	const homes = [...new Set([resolve(home), realPath(home)])];
	const dirs = new Set<string>();
	const files = new Set<string>();
	for (const h of homes) {
		for (const d of READ_DENY_DIR_NAMES) {
			const full = join(h, d);
			dirs.add(full);
			dirs.add(realPath(full));
		}
		for (const f of READ_DENY_FILE_NAMES) {
			const full = join(h, f);
			files.add(full);
			files.add(realPath(full));
		}
		// Match rules/read.ts Claude credential files (~/.claude/.credentials.json and ~/.claude-*/.credentials.json).
		const claudeCred = join(h, ".claude", ".credentials.json");
		files.add(claudeCred);
		files.add(realPath(claudeCred));
		for (const entry of readDir(h)) {
			if (entry.startsWith(".claude-")) {
				const extraCred = join(h, entry, ".credentials.json");
				files.add(extraCred);
				files.add(realPath(extraCred));
			}
		}
	}
	const customAgentDir = env.NYCODE_CODING_AGENT_DIR?.trim();
	if (customAgentDir) {
		const resolvedAgent = resolve(customAgentDir);
		for (const d of new Set([resolvedAgent, realPath(resolvedAgent)])) {
			for (const f of AGENT_DIR_SECRET_FILES) {
				const full = join(d, f);
				files.add(full);
				files.add(realPath(full));
			}
		}
	}
	return { dirs: [...dirs], files: [...files] };
}

function escapeSbpl(value: string): string {
	return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function buildSeatbeltProfile(
	mode: Exclude<SandboxMode, "off">,
	writablePaths: readonly string[],
	secretDirs: readonly string[],
	secretFiles: readonly string[],
): string {
	const lines: string[] = ["(version 1)", "(allow default)"];
	if (secretDirs.length > 0 || secretFiles.length > 0) {
		const filters = [
			...secretDirs.map((d) => `(subpath "${escapeSbpl(d)}")`),
			...secretFiles.map((f) => `(literal "${escapeSbpl(f)}")`),
		];
		lines.push(`(deny file-read* ${filters.join(" ")})`);
	}
	lines.push("(deny file-write*)");
	const allowedWrites = [
		'(literal "/dev/null")',
		'(literal "/dev/zero")',
		'(literal "/dev/tty")',
		'(subpath "/dev/fd")',
		...(mode === "workspace-write" ? writablePaths.map((p) => `(subpath "${escapeSbpl(p)}")`) : []),
	];
	lines.push(`(allow file-write* ${allowedWrites.join(" ")})`);
	return lines.join("\n");
}

function insideAny(filePath: string, dirs: readonly string[]): boolean {
	return dirs.some((d) => filePath === d || filePath.startsWith(`${d.replace(/\/+$/, "")}/`));
}

/**
 * Wrap a shell command+args in the OS sandbox when active.
 * Fails closed (throws) on unrecognized mode, missing OS backend binary, or unsupported platform.
 */
export function wrapSandboxedSpawn(
	command: string,
	args: readonly string[],
	cwd: string,
	deps: SandboxRuntimeDeps = {},
): SandboxedCommand {
	const env = deps.env ?? process.env;
	const resolution = getSandboxState(env);
	if (resolution.kind === "invalid") {
		throw new Error(`Invalid OS sandbox mode "${resolution.raw}". Valid values: ${VALID_SANDBOX_MODES.join(", ")}.`);
	}
	const mode = resolution.mode;
	if (mode === "off") {
		return { command, args: [...args], mode };
	}

	const platform = deps.platform ?? process.platform;
	const findExecutable = deps.findExecutable ?? ((name) => defaultFindExecutable(name, env));
	const pathExists = deps.pathExists ?? existsSync;
	const isDirectory = deps.isDirectory ?? defaultIsDirectory;
	const isRegularFile =
		deps.isRegularFile ?? (deps.pathExists ? (p: string) => pathExists(p) && !isDirectory(p) : defaultIsRegularFile);
	const realPath = deps.realPath ?? defaultRealPath;
	const readText = deps.readText ?? defaultReadText;
	const readDir = deps.readDir ?? defaultReadDir;
	const home = deps.home ?? homedir();
	const tempPath = resolve(deps.tempDir ?? env.TMPDIR ?? tmpdir());
	const resolvedCwd = realPath(resolve(cwd));

	const writablePaths = new Set<string>();
	if (mode === "workspace-write") {
		writablePaths.add(resolvedCwd);
		if (pathExists(tempPath)) writablePaths.add(realPath(tempPath));
		for (const gitDir of discoverGitWorktreeWritableDirs(resolvedCwd, {
			pathExists,
			isDirectory,
			isRegularFile,
			readText,
			realPath,
			home,
		})) {
			writablePaths.add(gitDir);
		}
	}
	const { dirs: secretDirs, files: secretFiles } = collectSecretMasks(home, env, realPath, readDir);

	if (platform === "linux") {
		const bwrapBin = findExecutable("bwrap");
		if (!bwrapBin) {
			throw new Error(
				`OS sandbox mode "${mode}" requires bubblewrap (bwrap) on Linux, which was not found in PATH.`,
			);
		}
		const bwrapArgs: string[] = ["--die-with-parent", "--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc"];
		if (mode === "read-only") {
			bwrapArgs.push("--tmpfs", "/tmp");
			const tmpRoots = [...new Set(["/tmp", realPath("/tmp")])];
			if (insideAny(resolvedCwd, tmpRoots) && !tmpRoots.includes(resolvedCwd)) {
				bwrapArgs.push("--ro-bind", resolvedCwd, resolvedCwd);
			}
		} else {
			for (const p of writablePaths) {
				bwrapArgs.push("--bind", p, p);
			}
		}
		const existingSecretDirs = secretDirs.filter((d) => pathExists(d) && isDirectory(d));
		for (const d of existingSecretDirs) {
			bwrapArgs.push("--tmpfs", d);
		}
		for (const f of secretFiles) {
			if (insideAny(f, existingSecretDirs) || insideAny(realPath(f), existingSecretDirs)) continue;
			if (pathExists(f) && !isDirectory(f)) {
				bwrapArgs.push("--ro-bind", "/dev/null", f);
			}
		}
		bwrapArgs.push("--chdir", resolvedCwd, "--", command, ...args);
		return { command: bwrapBin, args: bwrapArgs, mode };
	}

	if (platform === "darwin") {
		const seatbeltBin = findExecutable("/usr/bin/sandbox-exec") ?? findExecutable("sandbox-exec");
		if (!seatbeltBin) {
			throw new Error(`OS sandbox mode "${mode}" requires sandbox-exec on macOS, which was not found.`);
		}
		const profile = buildSeatbeltProfile(mode, [...writablePaths], secretDirs, secretFiles);
		return { command: seatbeltBin, args: ["-p", profile, command, ...args], mode };
	}

	throw new Error(
		`OS sandbox mode "${mode}" is not supported on platform "${platform}". Supported platforms: linux (bwrap), darwin (sandbox-exec).`,
	);
}
