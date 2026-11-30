// The Edit, Write and MultiEdit rules: protected and sensitive files, and writes outside the project.
// Port of the former Python guard's `check_file`.

import type { Finding } from "../lex/tokens.ts";
import { abspath, basename, expanduser, isabs, join, realpath, tempDir } from "../py-path.ts";
import { inside } from "./read.ts";

const ENV_SAFE_SUFFIXES = [".example", ".sample", ".template", ".dist"];
const ASK_WRITE_SUFFIXES = ["/.nycode/agent/local.env", "/.nycode/agent/mcp-auth.json"];
const SENSITIVE_DIR_NAMES = [".ssh", ".aws", ".gnupg", ".config/gh", ".kube", ".docker"];
const SENSITIVE_FILE_NAMES = [
	...[".nycode/agent/settings.json", ".nycode/agent/auth.json", ".local/bin/nycode"],
	...[
		".zshrc",
		".zshenv",
		".zprofile",
		".bashrc",
		".bash_profile",
		".profile",
		".netrc",
		".npmrc",
		".git-credentials",
	],
];
const KEY_FILE_SUFFIXES = [".pem", ".key", ".p12", ".pfx"];
const KEY_NAME_RE = /^id_(rsa|ed25519|ecdsa|dsa)/;

function sensitiveFile(path: string): Finding | undefined {
	const home = expanduser("~");
	const homes = [...new Set([home, realpath(home)])];
	const base = basename(path);
	if (ASK_WRITE_SUFFIXES.some((s) => path.endsWith(s))) return ["ask", `arquivo sensível ${path}`];
	if ((base === ".env" || base.startsWith(".env.")) && !ENV_SAFE_SUFFIXES.some((s) => base.endsWith(s))) {
		return ["ask", `arquivo de segredos ${base}`];
	}
	if (KEY_FILE_SUFFIXES.some((s) => base.endsWith(s)) || KEY_NAME_RE.test(base))
		return ["ask", `chave/certificado ${base}`];
	if (
		base === "auth.json" ||
		homes.some((h) => SENSITIVE_FILE_NAMES.some((n) => join(h, n) === path)) ||
		homes.some((h) => SENSITIVE_DIR_NAMES.some((n) => inside(path, join(h, n))))
	) {
		return ["ask", `arquivo sensível ${path}`];
	}
	return undefined;
}

/**
 * Writing git's own metadata: hooks and config run code or redirect the repository on the next git command, so they
 * are denied; any other path under `.git/` (refs, HEAD, index, a stale lock) asks.
 */
export function gitMetadataFinding(path: string): Finding | undefined {
	const at = path.lastIndexOf("/.git/");
	const inGit = at >= 0 ? path.slice(at + "/.git/".length) : path.endsWith("/.git") ? "" : undefined;
	if (inGit === undefined) return undefined;
	if (inGit === "config" || inGit === "hooks" || inGit.startsWith("hooks/"))
		return ["deny", `escrita em .git/${inGit} (hooks/config executam código no próximo git)`, "fs.git-hooks"];
	return ["ask", `escrita direta em metadados do git: ${path}`, "fs.git-metadata"];
}

/**
 * The memory store's STANDING.md holds directives only the user writes (/memory pin, or the user's own editor):
 * the agent never edits it. Matched as a STANDING.md under a `memory` directory, so a project file of that name is free.
 */
export function standingFinding(path: string): Finding | undefined {
	if (basename(path) !== "STANDING.md" || !/\/memory(?:\/|$)/.test(path.slice(0, -"/STANDING.md".length)))
		return undefined;
	return ["deny", `STANDING.md da memória só o usuário altera (/memory pin): ${path}`, "fs.memory-standing"];
}

/** Findings for writing `path`; sensitive files ask wherever they are, a protected one is denied. */
export function checkFile(path: string, cwd: string, project: string): Finding[] {
	if (path === "") return [];
	const raw = isabs(path) || path.startsWith("~") ? path : join(cwd || process.cwd(), path);
	const p = abspath(expanduser(raw));
	const real = realpath(p);
	const candidates = real === p ? [p] : [p, real];
	const hits = candidates
		.flatMap((c) => [gitMetadataFinding(c), standingFinding(c), sensitiveFile(c)])
		.filter((hit): hit is Finding => hit !== undefined);
	if (hits.length > 0) return [hits.find(([level]) => level === "deny") ?? hits[0]];
	const tmpRoots = [...new Set(["/tmp", tempDir(), "/var/tmp"].flatMap((r) => [r, realpath(r)]))];
	if (candidates.every((c) => tmpRoots.some((r) => inside(c, r)))) return [];
	const roots = [...new Set([project, cwd].filter((r) => r !== "").flatMap((r) => [abspath(r), realpath(r)]))];
	if (!candidates.every((c) => roots.some((r) => inside(c, r)))) {
		return [["ask", `fora do projeto: ${real === p ? p : `${p} -> ${real}`}`]];
	}
	return [];
}
