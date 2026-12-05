// Command segments: the tokens cut at the separators, with the shell syntax that is not a command (`( { then do`, `case`
// patterns, `name()`) taken out. Port of `_structure` and `segments` of permissions/parse.py.
export const SEPARATORS = new Set([";", "&&", "||", "|", "&", "|&", "\n", ";;", ";&", ";;&"]);
const CASE_SEPARATORS = new Set([";;", ";&", ";;&"]);
const START_DROP = new Set([
	...["{", "}", "!", "then", "do", "else", "elif", "if", "while", "until", "fi", "done", "esac", "builtin", "coproc"],
]);

/** A token made only of the character `ch` (Python `set(t) == {ch}`). */
const parenOnly = (t: string, ch: string): boolean => t !== "" && [...t].every((c) => c === ch);

/** Index proved by the surrounding length check; fail closed if that invariant is ever broken. */
function at<T>(values: readonly T[], index: number): T {
	const value = values[index];
	if (value === undefined) throw new Error("permission segment index out of bounds");
	return value;
}

function structure(input: string[], casePattern: boolean): [string[][], boolean] {
	let cur = input;
	let openedCase = false;
	const extra: string[][] = [];
	if (casePattern && cur.includes(")")) cur = cur.slice(cur.indexOf(")") + 1);
	while (cur.length > 0) {
		const t = at(cur, 0);
		if (t === "$" && cur.length > 1 && parenOnly(at(cur, 1), "(")) {
			cur = cur.slice(2);
		} else if (START_DROP.has(t) || parenOnly(t, "(") || parenOnly(t, ")")) {
			cur = cur.slice(1);
		} else if (t === "case") {
			let rest = cur.slice(1);
			if (rest.includes("in")) rest = rest.slice(rest.indexOf("in") + 1);
			if (rest.includes(")")) {
				openedCase = false;
				cur = rest.slice(rest.indexOf(")") + 1);
			} else {
				openedCase = true;
				cur = [];
			}
		} else if (t === "for" || t === "select") {
			return [[], false];
		} else if (t === "function") {
			cur = cur.slice(2);
			if (cur.length > 0 && at(cur, 0) === "()") cur = cur.slice(1);
		} else if (cur.length >= 2 && at(cur, 1) === "()") {
			extra.push(cur);
			cur = cur.slice(2);
		} else if (cur.length >= 3 && at(cur, 1) === "(" && at(cur, 2) === ")") {
			extra.push(cur);
			cur = cur.slice(3);
		} else {
			break;
		}
	}
	while (cur.length > 0 && (at(cur, cur.length - 1) === "}" || parenOnly(at(cur, cur.length - 1), ")")))
		cur = cur.slice(0, -1);
	return [[...(cur.length > 0 ? [cur] : []), ...extra], openedCase];
}

/** Marks a `)` that closes a subshell; the segment cut still happens at the `;` that follows it. */
const CLOSE_MARK = "\u0000)";

/**
 * Shell scope around a segment: `opens` is the `(`/`{` groups it starts (a `cd` inside does not outlive them),
 * `closes` the groups that end right after it and `detached` whether it runs in a pipeline or background job.
 */
export interface SegmentScope {
	/** One char per group the segment opens, in order: `(` (subshell) or `{` (runs in the current shell). */
	opens: string;
	closes: number;
	detached: boolean;
	/** The groups closed right after the segment are followed by `|`, `|&` or `&`: a `{ }` then runs in a subshell. */
	closeDetached: boolean;
}

/** The `(` and `{` that open a group at the head of a segment, and the `}` that close one. */
function headScope(cur: string[]): { opens: string; closes: number } {
	let opens = "";
	let closes = 0;
	for (const t of cur) {
		if (t === "{") opens += "{";
		else if (t === "}") closes++;
		else if (parenOnly(t, "(")) opens += "(".repeat(t.length);
		else if (!START_DROP.has(t)) break;
	}
	return { opens, closes };
}

/** The `[argv, pipedFromPrevious, scope]` list of a token list. */
export function segments(tokens: string[]): Array<[string[], boolean, SegmentScope]> {
	const out: Array<[string[], boolean, SegmentScope]> = [];
	let pendingOpens = "";
	const joined: string[] = [];
	for (let k = 0; k < tokens.length; k++) {
		const t = at(tokens, k);
		if (t === "(" && k > 0 && at(tokens, k - 1) === "$") joined[joined.length - 1] = ";";
		else if (t === "(" && k > 0 && !SEPARATORS.has(at(tokens, k - 1)) && (tokens[k + 1] ?? "") !== ")")
			joined.push(";");
		else if (t === ")" && k > 0 && at(tokens, k - 1) !== "(") joined.push(CLOSE_MARK, ";");
		else joined.push(t);
	}
	let cur: string[] = [];
	let piped = false;
	let nextPiped = false;
	let patternNext = false;
	let inCase = 0;
	const flush = (): void => {
		if (cur.length === 0) return;
		const isCase = at(cur, 0) === "case";
		if (at(cur, 0) === "esac") inCase = Math.max(0, inCase - 1);
		const [argvs, opened] = structure([...cur], patternNext && inCase > 0);
		if (isCase) inCase++;
		patternNext = opened;
		const head = headScope(cur);
		if (out.length > 0) at(out, out.length - 1)[2].closes += head.closes;
		pendingOpens += head.opens;
		for (const argv of argvs) {
			out.push([argv, piped, { opens: pendingOpens, closes: 0, detached: false, closeDetached: false }]);
			pendingOpens = "";
		}
	};
	for (const t of joined) {
		if (t === CLOSE_MARK) {
			flush();
			cur = [];
			if (out.length > 0) at(out, out.length - 1)[2].closes++;
			continue;
		}
		if (SEPARATORS.has(t)) {
			const before = out.length;
			flush();
			const detaches = t === "|" || t === "|&" || t === "&";
			for (let k = before; detaches && k < out.length; k++) at(out, k)[2].detached = true;
			if (detaches && out.length > 0 && headScope(cur).closes > 0) at(out, out.length - 1)[2].closeDetached = true;
			patternNext = patternNext || (CASE_SEPARATORS.has(t) && inCase > 0);
			cur = [];
			piped = false;
			nextPiped = t === "|" || t === "|&";
			continue;
		}
		if (cur.length === 0) {
			piped = nextPiped;
			nextPiped = false;
		}
		cur.push(t);
	}
	flush();
	return out;
}
