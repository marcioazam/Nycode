/**
 * A turn whose result was typed (H-N19, ADR-0070): a command wrote literal text into a file, and nothing that the turn ran
 * could have computed or checked it, because every command only looks at files, moves them or types text. It is read from
 * what the turn did, not from what the answer says. Of 3,412 stored Terminal-Bench 2.1 runs that ended with an answer, 83
 * ended like this and 46% of them failed, against 15% of all.
 *
 * Whatever is not understood (another tool, a substitution, a program that is not listed, a quote left open) counts as a
 * program, and the reminder stays out: a wrong guess costs a model call, a missed one costs nothing new.
 */
import { maskHeredocs } from "../../core/permissions/guard/lex/heredoc.ts";
import { segments } from "../../core/permissions/guard/lex/segments.ts";
import { joinContinuations, longOpt, shortFlags, tokenize } from "../../core/permissions/guard/lex/tokens.ts";
import { stripPrefixes } from "../../core/permissions/guard/lex/wrappers.ts";
import { basename } from "../../core/permissions/guard/py-path.ts";
import { hasSubstitution, splitSegments } from "../_shared/shell/shell-split.ts";

export interface TurnCall {
	name?: string;
	arguments?: Record<string, unknown>;
}

const LOOK_TOOLS = new Set(["read", "grep", "find", "ls"]);
/** Programs that show or move files. One that counts, sorts, compares or converts is not here: it computes. */
const LOOKS = new Set(
	(
		"cat head tail less more nl ls tree find stat file du df grep egrep fgrep rg sed which type pwd cd test [ [[ true : " +
		"mkdir chmod chown rm cp mv ln touch export unset set sleep"
	).split(" "),
);
const TYPES = new Set(["echo", "printf"]);
const HEREDOCS = new Set(["<<", "<<-", "<<<"]);
const INTO_FILE = new Set([">", ">>", ">|", "&>", "&>>"]);
const SYSTEM_BIN = /^\/(?:usr\/)?s?bin\/[^/]+$/;
/** A quoted text, kept as it is (one of its lines can start with #), or a line that is only a comment. */
const QUOTED_OR_COMMENT = /('[^']*'|"(?:[^"\\]|\\[\s\S])*"|\\[\s\S])|^[ \t]*#.*$/gm;

/** A look with an option that makes it compute, write a file or start a program. */
function computes(name: string, args: string[]): boolean {
	if (name === "find") return args.some((a) => /^-(?:exec|ok|fprint|fls)/.test(a));
	if (name === "sed") {
		const [flag, script = "", ...files] = args; // only `sed -n '1,20p' file`
		return flag !== "-n" || !/^[\d$,;p ]+$/.test(script) || files.some((a) => a.startsWith("-"));
	}
	if (!/grep$|^rg$/.test(name)) return false;
	const flags = shortFlags(args);
	return flags.has("-c") || longOpt(flags, "--count") || args.some((a) => a.startsWith("--pre"));
}

/** What a command does: `typed` a file, only `looked`, or `ran` something that could have computed the result. */
function judge(command: string): "typed" | "looked" | "ran" {
	const text = maskHeredocs(joinContinuations(command)).replace(QUOTED_OR_COMMENT, "$1");
	if (hasSubstitution(text) || splitSegments(text).length === 0) return "ran";
	const ends = new Set<string>(); // the closing words of here-documents, which come as commands of their own
	let typed = false;
	for (const [argv] of segments(tokenize(text))) {
		const [real] = stripPrefixes(argv);
		const [first, ...args] = real;
		if (first === undefined || (args.length === 0 && ends.has(first))) continue;
		if (first.includes("/") && !SYSTEM_BIN.test(first)) return "ran"; // `./test` is the project's own
		const name = basename(first);
		const doc = args.findIndex((a) => HEREDOCS.has(a));
		if (doc >= 0) ends.add((args[doc + 1] ?? "").replace(/^-/, ""));
		const types = TYPES.has(name) || (name === "cat" && doc >= 0);
		if (!types && (!LOOKS.has(name) || computes(name, args))) return "ran";
		const into = args.filter((a, i) => INTO_FILE.has(args[i - 1] ?? "") && !a.startsWith("/dev/"));
		if (into.length === 0) continue;
		if (!types) return "ran"; // the file holds what the program showed
		typed ||= into.some((path) => !path.startsWith("/tmp/")); // under /tmp it is a note of the model
	}
	return typed ? "typed" : "looked";
}

/** The calls of a turn wrote a file with typed text, and none of them ran a program. */
export function typedResult(calls: TurnCall[]): boolean {
	let typed = false;
	for (const call of calls) {
		if (LOOK_TOOLS.has(call.name ?? "")) continue;
		if (call.name !== "bash") return false;
		const did = judge(String(call.arguments?.command ?? ""));
		if (did === "ran") return false;
		typed ||= did === "typed";
	}
	return typed;
}
