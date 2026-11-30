// Bash commands that write git's own metadata (`.git/hooks`, `.git/config`, refs, HEAD): judged like the Edit tool, so
// `echo x > .git/hooks/pre-commit` is denied as `Write .git/hooks/pre-commit` is.
import type { Finding } from "../lex/tokens.ts";
import { abspath, expanduser, isabs, join } from "../py-path.ts";
import { gitMetadataFinding } from "../rules/edit.ts";
import { stripRedirects, targetDirs } from "./commands.ts";

const WRITE_REDIRECTS = new Set([">", ">>", ">|", "&>", "&>>", "<>"]);
/** Commands whose every operand is a path they write, create or remove. */
const EVERY_OPERAND = new Set(["rm", "unlink", "tee", "touch", "truncate", "chmod", "shred"]);
/** Commands whose last operand (or `-t DIR`) is the destination. */
const LAST_OPERAND = new Set(["cp", "mv", "install", "ln"]);

/** Findings of `name args` (and the redirections of `argv`) that write under a `.git` directory. */
export function gitWriteFindings(name: string, argv: string[], args: string[], cwd: string): Finding[] {
	const targets: string[] = [];
	for (const [i, t] of argv.entries()) if (WRITE_REDIRECTS.has(t) && i + 1 < argv.length) targets.push(argv[i + 1]);
	const operands = stripRedirects(args).filter((a) => !a.startsWith("-"));
	if (EVERY_OPERAND.has(name)) targets.push(...operands);
	if (LAST_OPERAND.has(name)) {
		const dirs = targetDirs(args);
		targets.push(...(dirs.length > 0 ? dirs : operands.slice(-1)));
	}
	const found: Finding[] = [];
	for (const target of targets) {
		if (!target.includes(".git")) continue;
		const raw = expanduser(target);
		const hit = gitMetadataFinding(abspath(isabs(raw) ? raw : join(cwd || process.cwd(), raw)));
		if (hit) found.push(hit);
	}
	return found;
}
