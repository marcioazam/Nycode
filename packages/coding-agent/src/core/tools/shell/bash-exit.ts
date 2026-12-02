/**
 * Classify shell exit codes to distinguish benign POSIX exit code 1 results (no grep/rg matches,
 * diff differences found, false test condition) from genuine command failures.
 *
 * Uses the existing shell lexer in `core/permissions/guard/lex/` and requires `hasStderr === false`
 * so syntax errors, missing files, or invalid flags on stderr still surface as tool errors.
 */

import { maskHeredocs } from "../../permissions/guard/lex/heredoc.ts";
import { segments } from "../../permissions/guard/lex/segments.ts";
import { tokenize } from "../../permissions/guard/lex/tokens.ts";
import { stripPrefixes } from "../../permissions/guard/lex/wrappers.ts";
import { basename } from "../../permissions/guard/py-path.ts";

export interface BashExitClassification {
	isError: boolean;
	semanticNote?: string;
}

const MATCH_SEARCH_COMMANDS = new Set(["grep", "egrep", "fgrep", "rg"]);
const DIFF_COMMANDS = new Set(["diff"]);
const TEST_COMMANDS = new Set(["test", "[", "[["]);
const HARMLESS_PRECEDING_COMMANDS = new Set(["cd", "pushd", "export", "unset", "true"]);

const GIT_GLOBAL_VALUE_OPTS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--super-prefix"]);

function hasStrictShellOption(allSegments: ReturnType<typeof segments>): boolean {
	for (const [argv] of allSegments) {
		const [real] = stripPrefixes(argv);
		if (real.length === 0 || basename(real[0]) !== "set") continue;
		for (let i = 1; i < real.length; i++) {
			const arg = real[i];
			if (arg === "-o" && i + 1 < real.length) {
				const opt = real[i + 1];
				if (opt === "errexit" || opt === "pipefail") return true;
				i++;
				continue;
			}
			if (arg.startsWith("-") && !arg.startsWith("--") && arg.includes("e")) {
				return true;
			}
		}
	}
	return false;
}

function resolveGitSubcommand(args: string[]): { subcommand?: string; subArgs: string[] } {
	let i = 0;
	while (i < args.length && args[i].startsWith("-")) {
		const opt = args[i];
		i++;
		if (GIT_GLOBAL_VALUE_OPTS.has(opt) && i < args.length) i++;
	}
	return { subcommand: args[i], subArgs: args.slice(i + 1) };
}

function classifySingleCommand(real: string[]): BashExitClassification | undefined {
	if (real.length === 0) return undefined;
	const cmd = basename(real[0]);
	const args = real.slice(1);

	if (MATCH_SEARCH_COMMANDS.has(cmd)) {
		return { isError: false, semanticNote: "[Exit code 1: no matches found]" };
	}
	if (DIFF_COMMANDS.has(cmd)) {
		return { isError: false, semanticNote: "[Exit code 1: differences found]" };
	}
	if (TEST_COMMANDS.has(cmd)) {
		return { isError: false, semanticNote: "[Exit code 1: condition evaluated to false]" };
	}
	if (cmd === "git") {
		const { subcommand, subArgs } = resolveGitSubcommand(args);
		if (subcommand === "diff" && (subArgs.includes("--quiet") || subArgs.includes("--exit-code"))) {
			return { isError: false, semanticNote: "[Exit code 1: differences found]" };
		}
		if (subcommand === "grep") {
			return { isError: false, semanticNote: "[Exit code 1: no matches found]" };
		}
	}
	return undefined;
}

/**
 * Determine whether a bash command's exit code should be treated as an error.
 * Rollback kill switch: `NYCODE_BASH_BENIGN_EXIT1=0` restores strict non-zero error reporting.
 */
export function classifyBashExit(
	command: string,
	exitCode: number | null,
	hasStderr: boolean,
	env: NodeJS.ProcessEnv = process.env,
): BashExitClassification {
	if (exitCode === 0) return { isError: false };
	if (env.NYCODE_BASH_BENIGN_EXIT1 === "0") return { isError: true };
	if (exitCode !== 1 || hasStderr) return { isError: true };

	const masked = maskHeredocs(command);
	const tokens = tokenize(masked);
	if (tokens.length === 0) return { isError: true };

	// Trailing background `&` does not carry the foreground command's benign exit-1.
	if (tokens[tokens.length - 1] === "&") return { isError: true };

	const parsedSegments = segments(tokens);
	if (parsedSegments.length === 0) return { isError: true };
	if (hasStrictShellOption(parsedSegments)) return { isError: true };

	// When compound short-circuit operators (`&&` / `||`) precede the final segment, an earlier
	// mutator or failing command may have caused exit code 1 before the final command even ran.
	const hasShortCircuit = tokens.includes("&&") || tokens.includes("||");
	if (hasShortCircuit && parsedSegments.length > 1) {
		for (let i = 0; i < parsedSegments.length - 1; i++) {
			const [prevReal] = stripPrefixes(parsedSegments[i][0]);
			const prevCmd = prevReal.length > 0 ? basename(prevReal[0]) : "";
			if (!HARMLESS_PRECEDING_COMMANDS.has(prevCmd)) {
				return { isError: true };
			}
		}
	}

	const [lastArgv] = parsedSegments[parsedSegments.length - 1];
	const [realLast] = stripPrefixes(lastArgv);
	return classifySingleCommand(realLast) ?? { isError: true };
}
