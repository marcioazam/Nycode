// Read, Grep and device rules of the guard: secrets are never read (cloud, git and npm credentials included, by the real
// path too), a Grep may not reach an area of secrets, and a write to /dev/* is denied outside a short list.
// Port of the rules of permissions/rules.py that do not depend on the Bash lexer.
import * as fs from "node:fs";
import type { Finding } from "../lex/tokens.ts";
import { abspath, basename, expanduser, isabs, join, nativeRealpath, normpath, realpath } from "../py-path.ts";

const GREP_LISTING_LIMIT = 20_000;
const MAX_BRACE_BRANCHES = 16;
const READ_DENY_DIR_NAMES = [".ssh", ".config/claude-secrets", ".gnupg", ".gcloud"];
const AGENT_DIR_SECRET_FILES = ["auth.json", "mcp-auth.json", ".credentials.json", "local.env"];
const READ_DENY_FILE_NAMES = [
	...[".codex/auth.json", ".config/mcp/secrets.env", ".nycode/agent/auth.json", ".nycode/agent/mcp-auth.json"],
	...[".nycode/agent/.credentials.json", ".nycode/agent/local.env"],
	...[".aws/credentials", ".netrc", ".git-credentials", ".config/gh/hosts.yml", ".docker/config.json", ".kube/config"],
	...[".npmrc", ".pypirc"],
];
const READ_ENV_SAFE_SUFFIXES = [".example", ".sample", ".template", ".dist"];
const READ_DENY_ENV_RE = /^\.env(\.[^\n]+)?\n?$/i;
const PROC_ENVIRON_RE = /^\/proc\/[^/]+(\/task\/[^/]+)?\/environ\n?$/;
const DEV_SAFE_RE = /^\/dev\/(null|zero|full|stdout|stderr|stdin|tty|fd\/[^\n]+|pts\/[^\n]+|shm\/[^\n]+)\n?$/;
const CLAUDE_CREDS_SUFFIX = "/.credentials.json";

function isCaseInsensitivePlatform(platform: NodeJS.Platform): boolean {
	return platform === "darwin" || platform === "win32";
}

function normalizeCase(text: string, fold: boolean): string {
	return fold ? text.toLowerCase() : text;
}

/** Match `<home>/.claude(-<profile>)?/.credentials.json` (optional trailing newline) in linear time. */
function isClaudeCredentialsPath(path: string, home: string, fold: boolean): boolean {
	const candidate = normalizeCase(path.endsWith("\n") ? path.slice(0, -1) : path, fold);
	const prefix = `${normalizeCase(home, fold)}/.claude`;
	if (!candidate.startsWith(prefix) || !candidate.endsWith(CLAUDE_CREDS_SUFFIX)) return false;
	const middle = candidate.slice(prefix.length, candidate.length - CLAUDE_CREDS_SUFFIX.length);
	return middle === "" || (middle.startsWith("-") && !middle.includes("/"));
}

/** The home directory and its real path: the list of secrets holds for both. */
function homes(): string[] {
	const home = expanduser("~");
	return [...new Set([home, realpath(home), nativeRealpath(home)])];
}

/** The custom agent directory (`NYCODE_CODING_AGENT_DIR`) and its real path, when configured. */
function agentDirs(): string[] {
	const raw = process.env.NYCODE_CODING_AGENT_DIR?.trim();
	if (!raw) return [];
	const dir = abspath(expanduser(raw));
	return [...new Set([dir, realpath(dir), nativeRealpath(dir)])];
}

export function inside(path: string, root: string): boolean {
	return root !== "" && (path === root || path.startsWith(`${root.replace(/\/+$/, "")}/`));
}

/** Writing to /dev/* is denied outside null, zero, full, stdout, stderr, stdin, tty and fd, pts and shm entries. */
export function devBlocked(target: string): boolean {
	if (!target.startsWith("/")) return false;
	const p = normpath(target).replace(/^\/+/, "/");
	return p.startsWith("/dev/") && !DEV_SAFE_RE.test(p);
}

const envDenied = (base: string): boolean => {
	const lower = base.toLowerCase();
	return READ_DENY_ENV_RE.test(lower) && !READ_ENV_SAFE_SUFFIXES.some((s) => lower.endsWith(s));
};

/**
 * Canonicalize a path for guard secret checks: resolves existing prefixes via `fs.realpathSync.native`
 * (with ancestor fallback for non-existent leaves) and folds case on case-insensitive platforms (`darwin`/`win32`).
 */
export function canonicalizePathForGuard(targetPath: string, platform: NodeJS.Platform = process.platform): string {
	const resolved = nativeRealpath(abspath(expanduser(targetPath)));
	return normalizeCase(resolved, isCaseInsensitivePlatform(platform));
}

/** `p` is absolute and normalized (the caller tests the real path too). */
export function readDenied(p: string, platform: NodeJS.Platform = process.platform): boolean {
	const fold = isCaseInsensitivePlatform(platform);
	const cmp = normalizeCase(p, fold);
	const hs = homes();
	const ads = agentDirs();
	return (
		hs.some((h) => READ_DENY_FILE_NAMES.some((f) => normalizeCase(join(h, f), fold) === cmp)) ||
		ads.some((d) => AGENT_DIR_SECRET_FILES.some((f) => normalizeCase(join(d, f), fold) === cmp)) ||
		hs.some((h) => READ_DENY_DIR_NAMES.some((d) => inside(cmp, normalizeCase(join(h, d), fold)))) ||
		hs.some((h) => isClaudeCredentialsPath(p, h, fold)) ||
		envDenied(basename(p)) ||
		PROC_ENVIRON_RE.test(p)
	);
}

/** Mandatory ripgrep exclude globs for filenames denied everywhere (safe .env.* suffixes stay searchable). */
export const GREP_DENY_GLOBS: readonly string[] = ["!.env", "!**/.env"];

/** Whether an absolute path (or its realpath target) is a denied secret for Read/Grep. */
export function isReadDenied(path: string, platform: NodeJS.Platform = process.platform): boolean {
	const p = abspath(path);
	return readDenied(p, platform) || readDenied(realpath(p), platform) || readDenied(nativeRealpath(p), platform);
}

export function resolveGuardPath(path: string, cwd: string): string {
	return abspath(expanduser(isabs(path) || path.startsWith("~") ? path : join(cwd || process.cwd(), path)));
}

/** Expands a single top-level `{a,b}` brace group into bounded candidate paths so `{.env,a.ts}` cannot bypass checks. */
export function expandBraceCandidates(raw: string): string[] {
	const open = raw.indexOf("{");
	if (open < 0) return [raw];
	const close = raw.indexOf("}", open + 1);
	if (close < 0) return [raw];
	const inner = raw.slice(open + 1, close);
	if (!inner.includes(",") || inner.includes("{")) return [raw];
	const prefix = raw.slice(0, open);
	const suffix = raw.slice(close + 1);
	const parts = inner.split(",").slice(0, MAX_BRACE_BRANCHES);
	return parts.map((part) => `${prefix}${part}${suffix}`);
}

/** Returns the resolved path if `path` (or its symlink target) points to a denied secret, else undefined. */
export function isSecretFile(
	path: string,
	cwd: string,
	platform: NodeJS.Platform = process.platform,
): string | undefined {
	if (path === "") return undefined;
	for (const candidate of expandBraceCandidates(path)) {
		if (candidate === "") continue;
		const p = resolveGuardPath(candidate, cwd);
		if (readDenied(p, platform) || readDenied(realpath(p), platform) || readDenied(nativeRealpath(p), platform)) {
			return p;
		}
	}
	return undefined;
}

/** The Read tool: a secret, or a link to one, is denied. */
export function checkRead(path: string, cwd: string, platform: NodeJS.Platform = process.platform): Finding[] {
	const denied = isSecretFile(path, cwd, platform);
	if (denied !== undefined) {
		return [
			["deny", `leitura de segredo bloqueada: ${denied}`, { ruleId: "secret.read-file", nonWaivableInChild: true }],
		];
	}
	return [];
}

/** A path that holds a secret deeper down, or anything under /proc; empty when it covers none. */
function coversSecret(p: string): string {
	if (p === "/proc" || p.startsWith("/proc/")) return "/proc";
	const root = p.replace(/\/+$/, "") || "/";
	const prefix = `${root}/`;
	const secrets = new Set<string>();
	for (const h of homes()) for (const n of [...READ_DENY_FILE_NAMES, ...READ_DENY_DIR_NAMES]) secrets.add(join(h, n));
	for (const d of agentDirs()) for (const f of AGENT_DIR_SECRET_FILES) secrets.add(join(d, f));
	for (const secret of [...secrets].sort()) {
		if (secret !== root && secret.startsWith(prefix)) return secret;
	}
	return "";
}

function isDirectory(p: string): boolean {
	try {
		return fs.statSync(p).isDirectory();
	} catch {
		return false;
	}
}

/** Why a Grep path (already absolute) is denied; empty when it is free. */
function grepDenied(p: string): string {
	if (readDenied(p)) return "segredo";
	if (homes().includes(p) || p === "/") return "diretório amplo (home ou raiz)";
	const covered = coversSecret(p);
	if (covered) return `ancestral de ${covered}`;
	if (!isDirectory(p)) return "";
	try {
		const dir = fs.opendirSync(p);
		try {
			for (let k = 0, e = dir.readSync(); e !== null; k++, e = dir.readSync()) {
				if (k >= GREP_LISTING_LIMIT) return "diretório grande demais para conferir";
				const full = join(p, e.name);
				if (
					readDenied(full) ||
					(e.isSymbolicLink() && (readDenied(realpath(full)) || readDenied(nativeRealpath(full))))
				)
					return `guarda ${e.name}`;
			}
		} finally {
			dir.closeSync();
		}
	} catch {
		return "";
	}
	return "";
}

/** The Grep tool (no path means the cwd): the Read denial, for a file, a tree or a directory. */
export function checkGrep(path: string | undefined, cwd: string): Finding[] {
	const rawList = path ? expandBraceCandidates(path) : [undefined];
	for (const raw of rawList) {
		const p = raw ? resolveGuardPath(raw, cwd) : abspath(cwd);
		for (const cand of new Set([p, realpath(p), nativeRealpath(p)])) {
			const why = grepDenied(cand);
			if (why) {
				return [
					[
						"deny",
						`Grep em área de segredos bloqueado (${why}): ${p}`,
						{ ruleId: "secret.grep-area", nonWaivableInChild: true },
					],
				];
			}
		}
	}
	return [];
}
