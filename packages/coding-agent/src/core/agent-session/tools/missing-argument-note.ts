/**
 * Python's error for a call without a required argument, as a traceback or pytest prints it: at the start of a line, with
 * the names in quotes (pytest cuts its summary line before them). The bound keeps one long line from costing quadratic time.
 */
const MISSING_ARGUMENT =
	/^(?:E +)?(?:[\w.]+\.)?TypeError: ([^\n]{0,300}?)missing \d+ required (?:positional|keyword-only) arguments?: ('[^\n]+)/gm;

/**
 * Content with a note as its last text block when a top-level `bash` result holds that error; else the same array
 * (ADR-0067). The error is usually silenced with any value that runs, and when the argument, or an optional one next to
 * it, selects a behaviour, the call then returns a wrong result without an error.
 */
export function withMissingArgumentNote<T extends { type: string }>(
	toolName: string,
	content: T[],
): (T | { type: "text"; text: string })[] {
	if (toolName !== "bash" || process.env.NYCODE_BASH_ARG_NOTE === "0") return content;
	const output = content.map((block) => (block.type === "text" ? (block as { text?: string }).text : "")).join("\n");
	const [, call = "", quoted = ""] = [...output.matchAll(MISSING_ARGUMENT)].at(-1) ?? [];
	const names = quoted.match(/(?<=')[^',\s]+(?=')/g);
	// A lambda and a function defined inside another are the agent's own code: nothing to read. A missing `self` is a method
	// called on its class.
	if (!names || names[0] === "self" || /<(?:lambda|locals)>/.test(call)) return content;
	const list = names.map((name) => `\`${name}\``).join(", ");
	return [
		...content,
		{
			type: "text",
			text: `[${list}: a required argument that you did not set can change what the call returns. Read what it and the arguments next to it do (help(), the docstring or the source), then set every one that describes your input, the optional ones too: a placeholder, or one left out, can give a wrong result without an error. If the library has a setting for your kind of input, use it even when the task does not mention it.]`,
		},
	];
}
