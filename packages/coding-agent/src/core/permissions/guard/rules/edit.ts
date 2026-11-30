// The Edit, Write and MultiEdit rules: protected and sensitive files, and writes outside the project.
// Port of the former Python guard's `check_file`.

import { type Finding, findingMeta } from "../lex/tokens.ts";
import { abspath, basename, expanduser, isabs, join, realpath, tempDir } from "../py-path.ts";
import { isGitMetadataPath } from "./git.ts";
import { inside } from "./read.ts";

const ENV_SAFE_SUFFIXES = [".example", ".sample", ".template", ".dist"];
const ASK_WRITE_SUFFIXES = ["/.nycode/agent/local.env", "/.nycode/agent/mcp-auth.json"];
const SENSITIVE_DIR_NAMES = [".ssh", ".aws", ".gnupg", ".config/gh", ".kube", ".docker", ".gcloud"];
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
	if (isGitMetadataPath(path)) {
		return [
			"deny",
			`mutação direta em metadados .git bloqueada: ${path}`,
			{ ruleId: "git.metadata-write", nonWaivableInChild: true },
		];
	}
	if (base.toUpperCase() === "STANDING.MD") {
		return [
			"ask",
			`arquivo protegido de instruções permanentes ${base}`,
			{ ruleId: "fs.standing-write", nonWaivableInChild: true },
		];
	}
	if (ASK_WRITE_SUFFIXES.some((s) => path.endsWith(s))) {
		return ["ask", `arquivo sensível ${path}`, { ruleId: "fs.sensitive-file" }];
	}
	if ((base === ".env" || base.startsWith(".env.")) && !ENV_SAFE_SUFFIXES.some((s) => base.endsWith(s))) {
		return ["ask", `arquivo de segredos ${base}`, { ruleId: "secret.env-write", nonWaivableInChild: true }];
	}
	if (KEY_FILE_SUFFIXES.some((s) => base.endsWith(s)) || KEY_NAME_RE.test(base)) {
		return ["ask", `chave/certificado ${base}`, { ruleId: "secret.key-write", nonWaivableInChild: true }];
	}
	if (
		base === "auth.json" ||
		homes.some((h) => SENSITIVE_FILE_NAMES.some((n) => join(h, n) === path)) ||
		homes.some((h) => SENSITIVE_DIR_NAMES.some((n) => inside(path, join(h, n))))
	) {
		return ["ask", `arquivo sensível ${path}`, { ruleId: "fs.sensitive-file", nonWaivableInChild: true }];
	}
	return undefined;
}

/** Findings for writing `path`; sensitive files ask wherever they are, a protected one is denied. */
export function checkFile(path: string, cwd: string, project: string): Finding[] {
	if (path === "") return [];
	const raw = isabs(path) || path.startsWith("~") ? path : join(cwd || process.cwd(), path);
	const p = abspath(expanduser(raw));
	const real = realpath(p);
	const candidates = real === p ? [p] : [p, real];
	const hits = candidates.map(sensitiveFile).filter((hit): hit is Finding => hit !== undefined);
	if (hits.length > 0) {
		const primary = hits.find(([level]) => level === "deny") ?? hits[0];
		const meta = findingMeta(primary);
		return [meta ? [primary[0], primary[1], meta] : [primary[0], primary[1]]];
	}
	const tmpRoots = [...new Set(["/tmp", tempDir(), "/var/tmp"].flatMap((r) => [r, realpath(r)]))];
	if (candidates.every((c) => tmpRoots.some((r) => inside(c, r)))) return [];
	const roots = [...new Set([project, cwd].filter((r) => r !== "").flatMap((r) => [abspath(r), realpath(r)]))];
	if (!candidates.every((c) => roots.some((r) => inside(c, r)))) {
		return [["ask", `fora do projeto: ${real === p ? p : `${p} -> ${real}`}`, { ruleId: "fs.outside-project" }]];
	}
	return [];
}
