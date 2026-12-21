/**
 * Item 11 of the headless-lean extension (docs/specs/0002-headless-lean.md): names a request cites as a tool between
 * backticks that the run without UI deactivated.
 */

// A name right after a backtick, ended by a backtick or whitespace: `run`, `run wait` and `run tail` all give `run`.
const CITED = /`([a-z_][a-z0-9_]*)(?=[`\s])/g;

const FALLBACK =
	"with the tools you have (for example, run a command in the foreground with `bash` and use its output where the request expected that tool's result).";

/** The note for the cited names that are in `inactive`, in order of first appearance; undefined when none is. */
export function missingToolNotice(prompt: string, inactive: ReadonlySet<string>): string | undefined {
	const names = [...new Set(Array.from(prompt.matchAll(CITED), (m) => m[1] as string))].filter((n) => inactive.has(n));
	if (names.length === 0) return undefined;
	const list = names.map((n) => `\`${n}\``).join(", ");
	const [verb, steps] = names.length === 1 ? ["is", "that step"] : ["are", "those steps"];
	return `The request names ${list}, which ${verb} not available in this non-interactive session. Do not stop or skip ${steps} because of it: do it ${FALLBACK}`;
}
