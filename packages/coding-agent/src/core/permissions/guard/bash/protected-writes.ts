// Bash commands that write a path the Edit tool protects: git's own metadata (`.git/hooks`, `.git/config`, refs, HEAD),
// the user-only STANDING.md of the memory store, and the fixed credential and control places (`~/.ssh`, the agent's
// settings.json, managed policy). `echo x > .git/hooks/pre-commit` is denied as
// `Write .git/hooks/pre-commit` is. A copy into a project secrets file (`cp x .env`) asks, as the Edit tool does; a
// redirect into `.env` stays free (shell scripts write ordinary files named that way).
import type { Finding } from "../lex/tokens.ts";
import { abspath, basename, expanduser, isabs, join, realpath } from "../py-path.ts";
import {
	gitMetadataFinding,
	isEnvSecretName,
	type ProtectedPlaces,
	protectedPlaceFinding,
	protectedPlaces,
	standingFinding,
} from "../rules/edit.ts";
import { QUOTED_PUNCT } from "../shlex.ts";
import { stripRedirects, targetDirs } from "./commands.ts";

const WRITE_REDIRECTS = new Set([">", ">>", ">|", "&>", "&>>", "<>"]);
/** Commands whose every operand is a path they write, create or remove. */
const EVERY_OPERAND = new Set(["rm", "unlink", "tee", "touch", "truncate", "chmod", "shred"]);
/** Commands whose last operand (or `-t DIR`) is the destination. */
const LAST_OPERAND = new Set(["cp", "mv", "install", "ln"]);
/** Copy commands whose last operand is the destination of a secrets-file check (`host:path` is remote). */
const COPY_DESTINATION = new Set([...LAST_OPERAND, "rsync", "scp"]);
const REMOTE_RE = /^[^/]*:/;

/** Findings of `name args` (and the redirections of `argv`) that write a protected path. */
export function protectedWriteFindings(name: string, argv: string[], args: string[], cwd: string): Finding[] {
	const targets: string[] = [];
	for (const [i, t] of argv.entries()) {
		const next = argv[i + 1];
		if (WRITE_REDIRECTS.has(t) && next !== undefined) targets.push(next);
	}
	const operands = stripRedirects(args).filter((a) => !a.startsWith("-"));
	if (EVERY_OPERAND.has(name)) targets.push(...operands);
	if (LAST_OPERAND.has(name)) {
		const dirs = targetDirs(args);
		targets.push(...(dirs.length > 0 ? dirs : operands.slice(-1)));
	}
	// `chmod` changes a mode, not content: `chmod 600 ~/.ssh/config` stays allowed (git metadata still is not).
	const modeOnly = new Set(name === "chmod" ? operands : []);
	const found: Finding[] = [];
	const copyTarget = COPY_DESTINATION.has(name) && targetDirs(args).length === 0 ? operands.at(-1) : undefined;
	if (copyTarget !== undefined && !REMOTE_RE.test(copyTarget) && isEnvSecretName(basename(copyTarget))) {
		found.push(["ask", `cópia para arquivo de segredos ${copyTarget}`]);
	}
	// Resolved once per command, not per target: a 256 KB command can name tens of thousands of targets.
	let places: ProtectedPlaces | undefined;
	for (const rawTarget of targets) {
		const target = rawTarget.startsWith(QUOTED_PUNCT) ? rawTarget.slice(QUOTED_PUNCT.length) : rawTarget;
		if (target === "" || target.includes("\0")) continue;
		places ??= protectedPlaces();
		const raw = expanduser(target);
		const p = abspath(isabs(raw) ? raw : join(cwd || process.cwd(), raw));
		// The real path too: a symlink to the credentials folder is the same write.
		for (const form of new Set([p, realpath(p)])) {
			const hit =
				gitMetadataFinding(form) ??
				standingFinding(form) ??
				(modeOnly.has(rawTarget) ? undefined : protectedPlaceFinding(form, places));
			if (hit) {
				found.push(hit);
				break;
			}
		}
	}
	return found;
}
