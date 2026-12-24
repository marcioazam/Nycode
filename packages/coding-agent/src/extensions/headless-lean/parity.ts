/**
 * Items 10 and 13 of the headless-lean extension (ADR-0055, docs/specs/0002-headless-lean.md): the prompt edits that
 * harness.headless.parity applies to a top-level headless Anthropic request. The `<mcp_servers>` and `<ponytail>`
 * sections and two `<rules>` lines leave the request, the `<headless>` section keeps only the verification sentence
 * the caller passes (removed when it passes none: harness.headless.verify off), and the working-contract entry keeps
 * its title and the two safety lines of `instructions/headless.md` (read at run time, the single source). Transforms
 * only: ./index.ts decides when they run (no UI, NYCODE_SUBAGENT_DEPTH unset or "0", not a subagent or fork-snapshot child).
 */
import { readBuiltinInstruction } from "../../core/prompts/builtin-instructions.ts";

type Block = { type?: string; text?: string; cache_control?: unknown };

// The working contract entry, as the core renders it (system-prompt.ts) and as `headlessFloor` leaves it (`Nycode, headless`).
const CONTRACT_ENTRY =
	/(<project_instructions path="[^"]*">\n# Working contract \((?:pi|[Nn]ycode)(?:, headless)?\)\n)[\s\S]*?(\n<\/project_instructions>)/;
const PARITY_SECTIONS = ["mcp_servers", "ponytail"];
// buildRules in system-prompt.ts adds both lines; the gpt-base-prompt extension words them differently (GPT models only).
const PARITY_DROPPED_RULES = new Set([
	"- Keep to the scope of the request: make the smallest sufficient change and stop once its acceptance criteria are met",
	"- When the task is ambiguous, read the repository's requirements and instructions before deciding what to build",
]);

/**
 * Working-contract rule of harness.headless.regressionTest (item 14): the owner's contract asks for a failing test
 * before a bug fix. "The failing test you were given does not count": with a looser text the model counted the test
 * that already failed as the fix's test and wrote none. The trigger names a fix request: a rule about any bug fix also
 * made the model write tests in feature tasks. The clause on forbidden changes keeps tasks that restrict files intact.
 */
export const REGRESSION_TEST_RULE =
	"- When the task asks you to fix a failing test or a reported bug in a project that has its own tests, also add a new " +
	"test for that bug that fails without your fix and passes with it (the failing test you were given does not count); " +
	"skip it only if the task forbids changing other files.";

/** The two safety bullets that end `instructions/headless.md` (the single source); undefined when the file is missing or short. */
export function safetyLines(): string[] | undefined {
	const lines = readBuiltinInstruction("headless")
		?.split("\n")
		.filter((l) => l.startsWith("- "));
	return lines && lines.length >= 2 ? lines.slice(-2) : undefined;
}

/** True when a section may start at `i`: the start of the text or a blank line before it. */
const atSectionStart = (text: string, i: number) => i === 0 || (i >= 2 && text.startsWith("\n\n", i - 2));

/**
 * Removes the first `<tag>...</tag>` section that starts at or after `from`, with one blank-line separator (prompt
 * sections are joined by blank lines): the section followed by a blank line, else the last one at the end of the text.
 * With `replacement` the section is replaced in place and the separator stays.
 * Same result as `(?<=^|\n\n)<tag>[\s\S]*?</tag>\n\n`, then `(?:^|\n\n)<tag>[\s\S]*?</tag>\n*$`, in linear time: a lazy
 * regex rescans the rest of the text for every unterminated opener a repository file may hold.
 */
function stripSection(text: string, tag: string, from: number, replacement?: string): string {
	const open = `<${tag}>`;
	const close = `</${tag}>`;
	// only the first opener that may start a section matters: with no closer after it there is none after a later one
	for (let i = text.indexOf(open, from); i !== -1; i = text.indexOf(open, i + 1)) {
		if (!atSectionStart(text, i)) continue;
		let closeAt = text.indexOf(close, i + open.length);
		while (closeAt !== -1 && !text.startsWith("\n\n", closeAt + close.length))
			closeAt = text.indexOf(close, closeAt + 1);
		if (closeAt === -1) break;
		return replacement === undefined
			? text.slice(0, i) + text.slice(closeAt + close.length + 2)
			: text.slice(0, i) + replacement + text.slice(closeAt + close.length);
	}
	let end = text.length;
	while (end > 0 && text[end - 1] === "\n") end--;
	if (!text.endsWith(close, end)) return text;
	const lastOpen = end - close.length - open.length;
	for (let i = text.indexOf(open, from); i !== -1 && i <= lastOpen; i = text.indexOf(open, i + 1)) {
		if (!atSectionStart(text, i)) continue;
		return replacement === undefined
			? text.slice(0, i === 0 ? 0 : i - 2)
			: text.slice(0, i) + replacement + text.slice(end);
	}
	return text;
}

function parityText(text: string, safety: string[] | undefined, verify: string | undefined): string {
	let out = safety
		? text.replace(CONTRACT_ENTRY, (_m, open: string, close: string) => `${open}\n${safety.join("\n")}${close}`)
		: text;
	// the custom sections follow the project context: a repository file may hold look-alikes, which stay
	const contextEnd = out.lastIndexOf("</project_context>");
	const from = contextEnd === -1 ? 0 : contextEnd + "</project_context>".length;
	for (const tag of PARITY_SECTIONS) out = stripSection(out, tag, from);
	out = stripSection(out, "headless", from, verify === undefined ? undefined : `<headless>\n${verify}\n</headless>`);
	// the real <rules> section precedes the project context; repository files may quote one
	const contextStart = out.indexOf("<project_context>");
	const head = contextStart === -1 ? out : out.slice(0, contextStart);
	return (
		head.replace(/<rules>\n[\s\S]*?\n<\/rules>/, (rules) =>
			rules
				.split("\n")
				.filter((line) => !PARITY_DROPPED_RULES.has(line))
				.join("\n"),
		) + (contextStart === -1 ? "" : out.slice(contextStart))
	);
}

/** New blocks and strings; the payload is returned only if it changed. */
export function parityPrompt(payload: unknown, safety: string[] | undefined, verify?: string): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) return undefined;
	let changed = false;
	const next = (system as Array<Block | null>).map((b) => {
		if (typeof b?.text !== "string") return b;
		const text = parityText(b.text, safety, verify);
		if (text === b.text) return b;
		changed = true;
		return { ...b, text };
	});
	if (!changed) return undefined;
	(payload as { system: unknown }).system = next;
	return payload;
}

/** A cached block emptied by `parityPrompt` and `splitCwd` is invalid for the API; drop it, its marker moves to the block before. */
export function dropEmptySystemBlocks(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system) || !(system as Array<Block | null>).some((b) => b?.text?.trim() === "")) return undefined;
	const next: Block[] = [];
	for (const b of system as Array<Block | null>) {
		if (!b) continue;
		if (b.text?.trim() !== "") next.push(b);
		else if (b.cache_control && next.length > 0) {
			const prev = next[next.length - 1] as Block;
			if (!prev.cache_control) next[next.length - 1] = { ...prev, cache_control: b.cache_control };
		}
	}
	(payload as { system: unknown }).system = next;
	return payload;
}
