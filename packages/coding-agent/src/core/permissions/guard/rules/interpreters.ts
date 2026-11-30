// Static inspection of inline interpreter one-liners (`python -c`, `node -e/--eval/-p`, `ruby -e`, `perl -e`,
// `php -r`, `lua -e`): blocks secret/credential access and destructive filesystem or shell operations.
import type { Finding } from "../lex/tokens.ts";
import { abspath } from "../py-path.ts";
import { isGitMetadataPath } from "./git.ts";
import { inside, isSecretFile, resolveGuardPath } from "./read.ts";

const PYTHON_NAME_RE = /^python[\d.]*$/;
const NODE_NAME_RE = /^node(?:js)?$/;
const LUA_NAME_RE = /^lua(?:jit)?[\d.]*$/;

const ENV_SAFE_SUFFIXES = [".example", ".sample", ".template", ".dist"];

// Linear regexes for secret file references inside inline interpreter code.
const ENV_REF_RE = /(?:^|['"`/\\(,\s])\.env(?:\.[A-Za-z0-9_-]{1,32})?(?=['"`)\s,;]|$)/g;
const SECRET_PATH_RES: readonly RegExp[] = [
	/\.ssh\/(?:id_[A-Za-z0-9_-]{1,24}|authorized_keys|config)\b/,
	/['"`][^'"`\n]{0,120}\/\.ssh(?:\/|['"`])/,
	/\.aws\/credentials\b/,
	/\.gcloud(?:\/|['"`\s]|$)/,
	/\.kube\/config\b/,
	/\.gnupg(?:\/|['"`\s]|$)/,
	/\.npmrc\b/,
	/\.netrc\b/,
	/\.pypirc\b/,
	/\.git-credentials\b/,
	/\.docker\/config\.json\b/,
	/\.nycode\/agent\/(?:auth\.json|mcp-auth\.json|\.credentials\.json|local\.env)\b/,
	/\.claude(?:-[A-Za-z0-9_-]{1,32})?\/\.credentials\.json\b/,
	/\/proc\/[^/\s'"`]{1,32}\/environ\b/,
];

// Inline shell execution / destructive FS patterns (linear, no nested quantifiers).
const SHELL_EXEC_RE =
	/\b(?:os\.system|os\.popen|subprocess\.(?:run|Popen|call|check_call|check_output)|child_process|execSync|spawnSync|execFileSync|shell_exec|passthru|proc_open|os\.execute)\b/;
const DANGEROUS_SHELL_TEXT_RE =
	/\b(?:rm\s+-[a-zA-Z]*r[a-zA-Z]*f|rm\s+-[a-zA-Z]*f[a-zA-Z]*r|mkfs\.|dd\s+if=|git\s+push\s+(?:-f|--force)|git\s+reset\s+--hard|chmod\s+-R\s+777\s+\/)\b/;
const DESTRUCTIVE_FS_RE =
	/\b(?:shutil\.rmtree|rmtree|rmSync|rmdirSync|unlinkSync|fs\.promises\.rm|fs\.rm|os\.unlink|os\.remove|FileUtils\.rm_rf|FileUtils\.rm_r|File\.unlink|File\.delete|remove_tree|unlink|rmdir)\s*\(/;
const STRING_LITERAL_RE = /['"]([^'"\n]{1,256})['"]/g;

const CATASTROPHIC_PREFIXES = new Set([
	"/",
	"~",
	"$HOME",
	"/etc",
	"/usr",
	"/var",
	"/bin",
	"/sbin",
	"/lib",
	"/boot",
	"/root",
	"/home",
]);

/** Extracts inline script snippets passed via `-c`, `-e`, `--eval`, `-p`, `--print`, `-r`, `-E`. */
export function extractInlineCode(name: string, args: string[]): string[] {
	const snippets: string[] = [];
	if (PYTHON_NAME_RE.test(name)) {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			if (a === "--") break;
			if (a === "-c" && i + 1 < args.length) {
				snippets.push(args[++i]);
			} else if (
				a.startsWith("-") &&
				!a.startsWith("--") &&
				a.length > 2 &&
				a.endsWith("c") &&
				i + 1 < args.length
			) {
				snippets.push(args[++i]);
			}
		}
	} else if (NODE_NAME_RE.test(name)) {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			if (a === "--") break;
			if ((a === "-e" || a === "--eval" || a === "-p" || a === "--print") && i + 1 < args.length) {
				snippets.push(args[++i]);
			} else if (a.startsWith("--eval=")) {
				snippets.push(a.slice("--eval=".length));
			} else if (a.startsWith("--print=")) {
				snippets.push(a.slice("--print=".length));
			}
		}
	} else if (name === "ruby" || LUA_NAME_RE.test(name)) {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			if (a === "--") break;
			if (a === "-e" && i + 1 < args.length) snippets.push(args[++i]);
		}
	} else if (name === "perl") {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			if (a === "--") break;
			if ((a === "-e" || a === "-E") && i + 1 < args.length) snippets.push(args[++i]);
		}
	} else if (name === "php") {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			if (a === "--") break;
			if (a === "-r" && i + 1 < args.length) snippets.push(args[++i]);
		}
	}
	return snippets;
}

function referencesSecret(code: string, cwd: string): boolean {
	for (const match of code.matchAll(ENV_REF_RE)) {
		const raw = match[0].replace(/^[^.]+/, "");
		if (!ENV_SAFE_SUFFIXES.some((s) => raw.endsWith(s))) return true;
	}
	if (SECRET_PATH_RES.some((re) => re.test(code))) return true;
	for (const match of code.matchAll(STRING_LITERAL_RE)) {
		const lit = match[1];
		if ((lit.includes("/") || lit.startsWith(".") || lit.startsWith("~")) && isSecretFile(lit, cwd) !== undefined) {
			return true;
		}
	}
	return false;
}

function hasOutsideWorkspaceDestructiveTarget(code: string, cwd: string): { outside: boolean; gitMeta: boolean } {
	const workspace = cwd ? abspath(cwd) : "";
	let outside = false;
	let gitMeta = false;
	for (const match of code.matchAll(STRING_LITERAL_RE)) {
		const lit = match[1];
		if (!lit || lit.length > 256) continue;
		// Skip obvious non-paths like module names or flags.
		const looksLikePath =
			lit.startsWith("/") ||
			lit.startsWith("~") ||
			lit.startsWith("./") ||
			lit.startsWith("../") ||
			lit.includes("/");
		if (!looksLikePath && lit !== ".git") continue;
		if (isGitMetadataPath(lit, cwd)) {
			gitMeta = true;
			continue;
		}
		if (CATASTROPHIC_PREFIXES.has(lit) || lit.startsWith("/etc/") || lit.startsWith("/usr/")) {
			outside = true;
			continue;
		}
		if (workspace) {
			const resolved = resolveGuardPath(lit, workspace);
			if (!inside(resolved, workspace)) outside = true;
		}
	}
	return { outside, gitMeta };
}

/** Static guard for inline interpreter one-liners (`python -c`, `node -e`, `ruby -e`, `perl -e`, `php -r`, `lua -e`). */
export function checkInterpreterOneLiner(name: string, args: string[], cwd: string): Finding[] {
	const snippets = extractInlineCode(name, args);
	if (snippets.length === 0) return [];
	const found: Finding[] = [];

	for (const code of snippets) {
		if (referencesSecret(code, cwd)) {
			found.push([
				"deny",
				`one-liner ${name} referenciando segredo/credencial bloqueado`,
				{ ruleId: "interpreter.secret-access", nonWaivableInChild: true },
			]);
		}
		if (SHELL_EXEC_RE.test(code)) {
			if (DANGEROUS_SHELL_TEXT_RE.test(code)) {
				found.push([
					"deny",
					`one-liner ${name} executando comando destrutivo via shell`,
					{ ruleId: "interpreter.dangerous-command", nonWaivableInChild: true },
				]);
			} else {
				found.push([
					"ask",
					`one-liner ${name} executando subprocesso/shell`,
					{ ruleId: "interpreter.shell-exec", nonWaivableInChild: true },
				]);
			}
		}
		if (DESTRUCTIVE_FS_RE.test(code)) {
			const targetCheck = hasOutsideWorkspaceDestructiveTarget(code, cwd);
			if (targetCheck.gitMeta) {
				found.push([
					"deny",
					`one-liner ${name} mutando metadados .git bloqueado`,
					{ ruleId: "git.metadata-mutation", nonWaivableInChild: true },
				]);
			} else if (targetCheck.outside) {
				found.push([
					"deny",
					`one-liner ${name} com operação destrutiva de filesystem fora do workspace`,
					{ ruleId: "interpreter.destructive-fs", nonWaivableInChild: true },
				]);
			} else {
				found.push([
					"ask",
					`one-liner ${name} com operação destrutiva de filesystem`,
					{ ruleId: "interpreter.destructive-fs", nonWaivableInChild: true },
				]);
			}
		}
	}
	return found;
}
