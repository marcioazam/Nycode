// How a tool's calls show in the chat: the contribution a plugin makes per tool (`ToolActivity`, keyed by tool
// name), the generic words for a call without one, the one-line summaries of runs of calls, and the text helpers
// those words are built with. The chat model (model.ts) places the calls; their words live here.
import type { ComponentType } from "react";
import type { NestedCall, ToolView } from "../chat/transcript.ts";
import type { Step, StepStatus } from "./model.ts";

/** A value when it is a string, else "": tools' arguments and details are JSON. */
export const stringOf = (value: unknown): string => (typeof value === "string" ? value : "");

/** A call's details as a record ({} without any). */
export const detailsOf = (tool: ToolView): Record<string, unknown> =>
	tool.details && typeof tool.details === "object" && !Array.isArray(tool.details) ? tool.details : {};

/** A file path's last part: `src/a.ts` is `a.ts`. */
export const fileName = (path: string): string => path.split("/").filter(Boolean).at(-1) ?? path;

/** A text's first non-empty line, trimmed. */
export const firstLine = (text: string): string =>
	text
		.split("\n")
		.find((line) => line.trim())
		?.trim() ?? "";

/** A text's last line, trimmed: a command's result. */
export const lastLine = (text: string): string | undefined => text.trimEnd().split("\n").at(-1)?.trim();

/** Markdown as plain words, for a one-line title: code spans, emphasis and links lose their markers. */
export const plainText = (text: string): string =>
	text
		.replace(/`([^`]*)`/g, "$1")
		.replace(/(\*\*|__|\*|_)(\S[^*_]*?)\1/g, "$2")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

/** The first sentence of a text, for a one-line description. */
export const sentence = (text: string): string => {
	const line = firstLine(text);
	const end = line.search(/[.!?](\s|$)/);
	return end > 0 ? line.slice(0, end + 1) : line;
};

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The kind of work a step is, for its icon: the activity's vocabulary, which tools pick from. */
export type Kind =
	| "command"
	| "search"
	| "read"
	| "edit"
	| "script"
	| "agent"
	| "artifact"
	| "file"
	| "port"
	| "message"
	| "handoff"
	| "tool";
/** A step's words: a verb and what it acted on, styled by what that is (a file, a command, the agent's words). */
export type Label = {
	kind: Kind;
	verb?: string | undefined;
	object?: string | undefined;
	style?: "file" | "code" | "words" | undefined;
	extra?: string | undefined;
};
/** A step for the sheet: its label in the past tense and, if there is more to say, a description. */
export type Described = { label: Label; description?: string | undefined; mono?: boolean | undefined };

/**
 * How a tool's calls show in the chat, contributed by the plugin that owns the tool (`ToolActivities`, keyed by tool
 * name). Every part is optional; a tool without a contribution, or a part left out, gets the generic one: the tool's
 * name and its first short string argument, a generic icon, its input as JSON and its output.
 */
export type ToolActivity = {
	/** The call's words in the past tense ("Ran npm test"), and a description (its result, why it failed). */
	describe?: (step: Step) => Described;
	/** Its words while it runs ("Running npm test"); without it, `describe`'s. */
	running?: (step: Step) => Label;
	/**
	 * One or two words for a call while it runs, where there is room for no more and its arguments are not known (a
	 * subagent's row in the sidebar: "Reading"); without it, the tool's name.
	 */
	brief?: string;
	/** Its main argument for its row in the sheet (`cwd`: the session's working directory, for relative paths). */
	argument?: (tool: ToolView, cwd: string | undefined) => string;
	/** How a failed call's row says it failed ("exit 1"); without it, "failed". */
	failure?: (tool: ToolView) => string | undefined;
	/**
	 * What a finished run's summary says for `count` of these calls ("ran a command", "ran 3 commands"). Tools that
	 * share the function count together (write and edit: "edited 2 files").
	 */
	summary?: (count: number) => string;
	/**
	 * Whether a call made something for the person, shown by `Result`, and where: after the turn's answer (an artifact's
	 * card, a sent file, an opened port), or in place, right after the call (an artifact the agent asked to show
	 * inline: the run of calls splits around it). `false` or absent: nothing.
	 */
	hasResult?: (tool: ToolView) => ResultPlacement | false;
	/** The call's inline detail; `NestedCalls` expands the calls it made in place. */
	Detail?: ComponentType<{ step: Step }>;
	/**
	 * The calls this call made to other tools (a script's), when its tool keeps their final list in its result's
	 * `details`: read from there once settled. `tool.calls` holds the ones Durable shows (live, or the last seen); return
	 * it, or a list built from it, otherwise. Without it, `tool.calls`.
	 */
	nestedCalls?: (tool: ToolView) => readonly NestedCall[] | undefined;
	/**
	 * How an entry of this call's own calls that groups `count` identical calls in a row says so ("20 runs, 1 failed").
	 * Without it, the summary of those calls ("Ran 20 commands · 1 failed").
	 */
	repeated?: (count: number, failed: number) => string;
	/** How the input of another call's call of this tool shows in its detail (a command line); without it, JSON. */
	CallInput?: ComponentType<{ call: NestedCall }>;
	/** What the detail of another call's call of this tool adds below its input and output (a link to what it made). */
	CallDetail?: ComponentType<{ call: NestedCall }>;
	/**
	 * The call's result for the person, where `hasResult` places it; `inline`: in the chat (an inline artifact shows
	 * itself too), not in a detail.
	 */
	Result?: ComponentType<{ tool: ToolView; inline: boolean }>;
};
/** Where a call's result for the person shows: after the turn's answer, or in place, right after the call. */
export type ResultPlacement = "after" | "inline";
/** Contributions by tool name. */
export type ToolActivityTable = ReadonlyMap<string, ToolActivity>;

/** A tool's first short string argument: what the generic label names. */
function shortArgument(tool: ToolView): string {
	const value = Object.values(tool.args).find((each) => typeof each === "string" && each.trim());
	return typeof value === "string" ? firstLine(value).slice(0, 120) : "";
}

/** The first line of a failed call's output: what went wrong. */
export const failureOf = (step: Step): string | undefined =>
	step.status === "error" ? firstLine(step.tool.output) || undefined : undefined;

/** The plain words of a label, for screen readers and tests. */
export const plain = (label: Label) => [label.verb, label.object, label.extra].filter(Boolean).join(" ");

/** A step for the sheet: its tool's words, or the tool's name and first short argument. */
export function describe(step: Step, tools: ToolActivityTable): Described {
	const own = tools.get(step.tool.name)?.describe;
	if (own) return own(step);
	const object = shortArgument(step.tool);
	return {
		label: { kind: "tool", verb: step.tool.name, ...(object ? { object, style: "code" as const } : {}) },
		...(failureOf(step) ? { description: failureOf(step) } : {}),
		mono: true,
	};
}

/** A step for the ticker: its label in the present tense while it runs. */
export function live(step: Step, tools: ToolActivityTable): Label {
	const running = tools.get(step.tool.name)?.running;
	return step.status === "running" && running ? running(step) : describe(step, tools).label;
}

/** A call's main argument for its row in the sheet. */
export function argumentOf(tool: ToolView, tools: ToolActivityTable, cwd: string | undefined): string {
	const own = tools.get(tool.name)?.argument;
	return own ? own(tool, cwd) : shortArgument(tool);
}

/** Nested calls as calls of their own, by call: the same nested call keeps its object. */
const nestedViews = new WeakMap<NestedCall, ToolView>();

/**
 * A call and the calls it made (a script's), each a call whose result may show for the person: a nested call's tool
 * places its result as a top-level call's would (`hasResult`), from its arguments and status (it has no result).
 */
export function withResults(tool: ToolView): ToolView[] {
	const nested = (tool.calls ?? []).flatMap((call) => {
		if (typeof call.args === "string") return [];
		let view = nestedViews.get(call);
		if (!view) {
			view = {
				id: call.id,
				name: call.name,
				args: call.args,
				status: call.status,
				output: call.output ?? "",
				images: [],
			};
			nestedViews.set(call, view);
		}
		return [view];
	});
	return [tool, ...nested];
}

/** Where a call's result for the person shows, if it made one. */
export const placement = (tool: ToolView, tools: ToolActivityTable): ResultPlacement | false =>
	tools.get(tool.name)?.hasResult?.(tool) || false;

/** A duration as a reader says it: 12s, 1m 05s, 1h 02m. */
export function elapsed(ms: number): string {
	const seconds = Math.max(0, Math.floor(ms / 1000));
	if (seconds < 60) return `${seconds}s`;
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
	return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** A step's state for its row in the sheet: done with its time, how it failed, running. */
export function stepState(step: Step, tools: ToolActivityTable): string {
	const { tool } = step;
	if (step.status === "running") return "● running";
	if (step.status === "error")
		return `✗ ${tool.status === "interrupted" ? "interrupted" : (tools.get(tool.name)?.failure?.(tool) ?? "failed")}`;
	const ms = tool.durationMs;
	if (ms === undefined) return "✓";
	return `✓ ${ms < 1000 ? `${Math.round(ms)}ms` : ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : elapsed(ms)}`;
}

/** The summary's words for a tool without its own: "used web_fetch", "used web_fetch 3 times". */
const usedTool = (name: string) => (count: number) => (count === 1 ? `used ${name}` : `used ${name} ${count} times`);

/**
 * One line for a finished run of calls: the tools' own words for what they did, counted, in the order they did it
 * ("Read 3 files, ran 2 commands"). `failures: false` leaves out the failures.
 */
export function summary(steps: readonly Step[], tools: ToolActivityTable, { failures = true } = {}): string {
	// Keyed by the words' function (tools sharing it count together), or by the name of a tool without one.
	const counts = new Map<unknown, { words: (count: number) => string; count: number }>();
	for (const step of steps) {
		const own = tools.get(step.tool.name)?.summary;
		const key = own ?? step.tool.name;
		const entry = counts.get(key) ?? { words: own ?? usedTool(step.tool.name), count: 0 };
		entry.count++;
		counts.set(key, entry);
	}
	const parts = [...counts.values()].map(({ words, count }) => words(count));
	const errors = failures ? steps.filter((step) => step.status === "error").length : 0;
	return `${capitalized(parts.join(", ") || "done")}${errors ? ` · ${errors} failed` : ""}`;
}

/** A tool's arguments, parsed when a settled list kept them as JSON text (cut texts stay unparsed). */
export const parsedArgs = (args: NestedCall["args"]): Record<string, unknown> => {
	if (typeof args !== "string") return args;
	try {
		const value: unknown = JSON.parse(args);
		return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
	} catch {
		return {};
	}
};

/** Comparison key for nested-call arguments: parsed objects compare canonically; unparseable strings compare verbatim. */
function nestedArgsKey(args: NestedCall["args"]): string {
	if (typeof args !== "string") return `o:${JSON.stringify(args)}`;
	try {
		const value: unknown = JSON.parse(args);
		if (value && typeof value === "object" && !Array.isArray(value)) return `o:${JSON.stringify(value)}`;
	} catch {
		// Unparseable or truncated JSON text stays distinct by its raw string.
	}
	return `s:${args}`;
}

export const callStatus = (status: string): StepStatus =>
	status === "error" || status === "interrupted" ? "error" : status === "done" ? "done" : "running";

/** Consecutive calls of a script with the same tool and arguments, as one timeline entry. */
export type CallGroup = {
	key: string;
	calls: NestedCall[];
	label: Label;
	description?: string | undefined;
	mono?: boolean | undefined;
	status: StepStatus;
};

/** A nested call as a call of its own, for its tool's words. */
const nestedTool = (call: NestedCall): ToolView => ({
	id: call.id,
	name: call.name,
	args: parsedArgs(call.args),
	status: call.status,
	output: "",
	images: [],
});

/**
 * A call's own calls (a script's), repeated identical calls in a row merged: 20 test runs are one entry, described by
 * the calling tool's words for repeats (`parent`: its name).
 */
export function groupCalls(calls: readonly NestedCall[], tools: ToolActivityTable, parent: string): CallGroup[] {
	const groups: CallGroup[] = [];
	for (const call of calls) {
		const last = groups.at(-1);
		const first = last?.calls[0];
		if (
			last &&
			first &&
			first.depth === call.depth &&
			first.name === call.name &&
			nestedArgsKey(first.args) === nestedArgsKey(call.args)
		) {
			last.calls.push(call);
			continue;
		}
		const status = callStatus(call.status);
		const { label, mono } = describe({ id: call.id, status, tool: nestedTool(call) }, tools);
		// A call another call made (a subagent's read inside a script) says so: the list does not indent.
		groups.push({
			key: call.id,
			calls: [call],
			label: call.depth ? { ...label, extra: "nested" } : label,
			...(mono ? { mono } : {}),
			...(call.error ? { description: call.error } : {}),
			status,
		});
	}
	const repeated = tools.get(parent)?.repeated;
	for (const group of groups) {
		const statuses = group.calls.map((call) => callStatus(call.status));
		group.status = statuses.includes("running") ? "running" : statuses.includes("error") ? "error" : "done";
		if (group.calls.length > 1) {
			const failed = statuses.filter((status) => status === "error").length;
			group.description = repeated
				? repeated(group.calls.length, failed)
				: summary(
						group.calls.map((call, index) => ({ id: call.id, tool: nestedTool(call), status: statuses[index]! })),
						tools,
					);
		} else if (!group.description && group.calls[0]?.output) group.description = lastLine(group.calls[0].output);
	}
	return groups;
}
