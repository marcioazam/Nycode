// A turn's activity: what the agent did between a person's message and its answer. Derived from the transcript's
// items: `chatItems` keeps each response's thinking and text in the transcript, in their order, and turns each run of
// consecutive tool calls into an activity item (a wheel in the chat, expandable steps in the right-hand panel). A turn's last text is its
// answer, followed by the results meant for the person (artifacts, sent files, opened ports). A result its tool shows
// in place (an inline artifact) comes right after its call instead, splitting the run of calls around it. How much of
// that shows in the transcript, and how much goes on the wheels, is settings.json's `detail` (`Detail`).
import type { AssistantMessage } from "@nycode/ai";
import type { Item, ToolView } from "../chat/transcript.ts";
import { placement, type ToolActivityTable, withResults } from "./tools.ts";

export type StepStatus = "running" | "done" | "error";
/** One tool call of an activity. */
export type Step = { id: string; tool: ToolView; status: StepStatus };
/**
 * How much of a turn the transcript shows (settings.json `detail`), the rest on its wheels:
 * 1. only the answer and its results; the turn's thinking, texts and calls on one wheel;
 * 2. the agent's texts between its calls too; thinking and calls on a wheel between them (the default);
 * 3. thinking too, collapsed to a line; only runs of calls on wheels;
 * 4. thinking in full, and each call as its own row: no wheels.
 */
export type Detail = 1 | 2 | 3 | 4;
/** Owner decision: 2 (texts in the transcript, thinking and calls on wheels between them). */
export const DEFAULT_DETAIL: Detail = 2;
/** A thinking block or a text on a wheel (detail 1 and 2). */
export type Words = { kind: "thought" | "text"; id: string; text: string; live: boolean };
/** What a wheel rolls through, in order: its tool calls, and at detail 1 and 2 thinking (and texts) among them. */
export type WheelEntry = { kind: "call"; step: Step } | Words;

/** The thought a working wheel shows below it: its newest, also while it streams; none once the wheel is done. */
export function wheelThought(entries: readonly WheelEntry[], working: boolean): Words | undefined {
	return working ? entries.findLast((entry): entry is Words => entry.kind === "thought") : undefined;
}

/** The items the chat shows: the transcript's people, markers and failures, and each turn's parts in order. */
export type ChatItem =
	| Exclude<Item, { type: "assistant" } | { type: "tool" }>
	| {
			type: "activity";
			key: string;
			/** The run's tool calls. */
			steps: Step[];
			/** At detail 1 and 2: everything on the wheel in order, thinking (and texts) among the calls. */
			entries?: WheelEntry[];
			/** At detail 4: the calls as rows, one each, not a wheel. */
			rows?: true;
			/** The agent is still at it: the row is a ticker, not a summary. */
			working: boolean;
			/** The responses whose calls it shows, for a search hit on one of them. */
			entryIds?: number[];
			/** When the run began (the response with its first call) and, once done, ended, in ms. */
			startedAt?: number;
			endedAt?: number;
	  }
	| {
			/** A thinking block, collapsed to one line in place. */
			type: "thought";
			key: string;
			entryId?: number;
			text: string;
			/** Still streaming: "Thinking…". */
			live: boolean;
			/** At detail 4: open, in full. */
			full?: true;
	  }
	| {
			/** The agent's text between its calls, as prose; the turn's last text is its answer instead. */
			type: "text";
			key: string;
			entryId?: number;
			text: string;
	  }
	| {
			type: "answer";
			key: string;
			/** The entry with the answer: for Reply. */
			entryId?: number;
			text: string;
			/** The response it ends: for a stop, an error or the length limit below it. */
			message: AssistantMessage;
			streaming: boolean;
	  }
	| {
			type: "results";
			key: string;
			/**
			 * Calls whose result is for the person: an artifact, a sent file, an opened port. After the answer, those of
			 * the whole turn; in place, the one call before it (`ToolActivity.hasResult` says which).
			 */
			tools: ToolView[];
	  };

const toolStatus = (tool: ToolView): StepStatus =>
	tool.status === "error" || tool.status === "interrupted" ? "error" : tool.status === "done" ? "done" : "running";

/** The entry a chat item shows, for the kinds that show one. */
export function chatItemEntryId(item: ChatItem): number | undefined {
	return item.type === "user" || item.type === "thought" || item.type === "text" || item.type === "answer"
		? item.entryId
		: undefined;
}

type Response = Extract<Item, { type: "assistant" }>;
/** A run of consecutive tool calls, with the responses that made them (for its time). */
type Calls = { type: "calls"; key: string; steps: Step[]; from: Response[]; entries?: WheelEntry[] };
/** A result shown in place, right after its call. */
type InPlace = Extract<ChatItem, { type: "results" }>;
type Part = Calls | InPlace | Extract<ChatItem, { type: "thought" | "text" }>;

/** Calls with the nested calls their tools' contributions give, by table: the same call keeps its object. */
const withNested = new WeakMap<ToolActivityTable, WeakMap<ToolView, ToolView>>();

/**
 * A call with its own calls as its tool's contribution reads them (`ToolActivity.nestedCalls`: a script's final list
 * from its result), else as Durable showed them (`tool.calls`).
 */
function resolveNested(tool: ToolView, tools: ToolActivityTable): ToolView {
	const own = tools.get(tool.name)?.nestedCalls;
	if (!own) return tool;
	const resolved = withNested.get(tools) ?? new WeakMap<ToolView, ToolView>();
	withNested.set(tools, resolved);
	let made = resolved.get(tool);
	if (!made) {
		const calls = own(tool);
		if (calls === tool.calls) made = tool;
		else {
			const { calls: _, ...rest } = tool;
			made = calls ? { ...rest, calls } : rest;
		}
		resolved.set(tool, made);
	}
	return made;
}

const stepOf = (tool: ToolView, tools: ToolActivityTable): Step => {
	const resolved = resolveNested(tool, tools);
	return { id: tool.id, tool: resolved, status: toolStatus(resolved) };
};

/**
 * A run of responses as its parts in order: thinking, text, runs of calls (results whose call is outside the loaded
 * window join them) and results shown in place, each after its call, ending its run of calls. A run of calls that
 * comes first, or right after a result in place, is keyed by what came before it (`after`, the result), so its wheel
 * is the same row as the one that waited for it.
 */
function partsOf(run: readonly Item[], live: boolean, after: string, tools: ToolActivityTable): Part[] {
	const parts: Part[] = [];
	const calls = (key: string, from?: Response): Calls => {
		const last = parts.at(-1);
		if (last?.type === "calls") {
			if (from && last.from.at(-1) !== from) last.from.push(from);
			return last;
		}
		const made: Calls = {
			type: "calls",
			key: !last ? `activity:${after}` : last.type === "results" ? `activity:${last.key}` : key,
			steps: [],
			from: from ? [from] : [],
		};
		parts.push(made);
		return made;
	};
	const call = (key: string, tool: ToolView, from?: Response) => {
		const step = stepOf(tool, tools);
		calls(key, from).steps.push(step);
		const inline = withResults(step.tool).filter((each) => placement(each, tools) === "inline");
		if (inline.length) parts.push({ type: "results", key: `results:${tool.id}`, tools: inline });
	};
	for (const item of run) {
		if (item.type === "tool") {
			call(`activity:${item.key}`, item.tool);
			continue;
		}
		if (item.type !== "assistant") continue;
		const tools = new Map(item.tools.map((tool) => [tool.id, tool]));
		const last = item.message.content.length - 1;
		const entry = item.entryId === undefined ? {} : { entryId: item.entryId };
		for (const [index, part] of item.message.content.entries()) {
			const key = `${item.key}:${index}`;
			if (part.type === "thinking" && part.thinking.trim()) {
				const thinking = item.streaming && live && index === last;
				const before = parts.at(-1);
				// Thinking right after thinking (nothing shown between them) is one thought: its texts in order.
				if (before?.type === "thought")
					parts[parts.length - 1] = {
						...before,
						text: `${before.text}\n\n${part.thinking}`,
						live: thinking,
					};
				else parts.push({ type: "thought", key: `thought:${key}`, ...entry, text: part.thinking, live: thinking });
			} else if (part.type === "text" && part.text.trim())
				parts.push({ type: "text", key: `text:${key}`, ...entry, text: part.text });
			else if (part.type === "toolCall") {
				const tool = tools.get(part.id) ?? {
					id: part.id,
					name: part.name,
					args: part.arguments ?? {},
					status: "pending" as const,
					output: "",
					images: [],
				};
				call(`activity:${key}`, tool, item);
			}
		}
	}
	return parts;
}

/** A run of calls as its wheel: live while it is the turn's last part and the agent works. */
function activityOf(calls: Calls, responses: readonly Response[], working: boolean): ChatItem {
	const first = calls.from[0];
	const last = calls.from.at(-1);
	const startedAt = first?.message.timestamp;
	// Done: when the next response began, or the last response's calls ended.
	const next = last ? responses[responses.indexOf(last) + 1] : undefined;
	const endedAt =
		working || !last
			? undefined
			: (next?.message.timestamp ??
				last.message.timestamp + last.tools.reduce((sum, each) => sum + (each.durationMs ?? 0), 0));
	const entryIds = calls.from.flatMap((item) => (item.entryId === undefined ? [] : [item.entryId]));
	return {
		type: "activity",
		key: calls.key,
		steps: calls.steps,
		working,
		entryIds,
		...(startedAt ? { startedAt } : {}),
		...(startedAt && endedAt ? { endedAt } : {}),
	};
}

/**
 * A run's chat items: its thinking, texts and runs of calls in order, the answer (its last text, when nothing came
 * after it), the results. `after`: the key of the item before the run.
 */
function runItems(
	run: readonly Item[],
	working: boolean,
	after: string,
	tools: ToolActivityTable,
	detail: Detail,
): ChatItem[] {
	const first = run[0]!;
	let parts = partsOf(run, working, after, tools);
	// At detail 1 the turn has one wheel: results meant to show in place join those after the answer (still drawn in
	// full there), rather than splitting it.
	if (detail === 1) parts = parts.filter((part) => part.type !== "results");
	const responses = run.filter((item): item is Response => item.type === "assistant");
	const response = responses.at(-1);
	const last = parts.at(-1);
	// The run's last text is its answer, when nothing came after it. At detail 1 only once the run is over: while the
	// agent works a text may still turn out to be a note (a call follows), so it stays on the wheel until then, and the
	// answer arrives in the transcript once, when the agent stopped (the row fades in, as new rows do).
	const answer = last?.type === "text" && !(detail === 1 && working) ? last : undefined;
	if (answer) parts.pop();
	// What goes on the wheels with the calls (detail 1: thinking and texts; 2: thinking), merged into them.
	if (detail <= 2) parts = wheels(parts, responses, after, detail === 1 ? ["thought", "text"] : ["thought"]);
	const final = parts.at(-1);
	const notice =
		response && ["error", "aborted", "length"].includes(response.message.stopReason) && !response.streaming;
	const items: ChatItem[] = parts.map((part) =>
		part.type === "calls"
			? {
					...activityOf(part, responses, working && !answer && part === final),
					...(part.entries ? { entries: part.entries } : {}),
					...(detail === 4 ? { rows: true as const } : {}),
				}
			: part.type === "thought" && detail === 4
				? { ...part, full: true as const }
				: part,
	);
	// Working on a response that shows nothing yet (the first, or the next after a result in place): the activity row,
	// waiting.
	if (working && !answer && (!final || final.type === "results"))
		items.push({
			type: "activity",
			key: `activity:${final ? final.key : after}`,
			steps: [],
			working: true,
		});
	if (response && (answer || notice))
		items.push({
			type: "answer",
			// The answer is its text's row: a text that turns out not to be the last (a call follows) keeps its row.
			key: answer?.key ?? `answer:${response.key}`,
			...(response.entryId !== undefined ? { entryId: response.entryId } : {}),
			text: answer?.text ?? "",
			message: response.message,
			streaming: response.streaming,
		});
	const results = parts.flatMap((part) =>
		part.type === "calls"
			? part.steps.flatMap((step) =>
					withResults(step.tool).filter((each) => {
						const where = placement(each, tools);
						return where === "after" || (where === "inline" && detail === 1);
					}),
				)
			: [],
	);
	if (results.length) items.push({ type: "results", key: `results:${first.key}`, tools: results });
	return items;
}

/**
 * Parts with the thinking or texts of `kinds` merged into the runs of calls around them: each stretch between the
 * parts that stay in the transcript is one wheel, keyed by its first part (the turn's first by the item before the run,
 * `after`, as the wheel that waited for it), timed by the responses of its calls and thinking.
 */
function wheels(
	parts: readonly Part[],
	responses: readonly Response[],
	after: string,
	kinds: readonly ("thought" | "text")[],
): Part[] {
	const merged: Part[] = [];
	for (const part of parts) {
		// A result in place, or what this level keeps in the transcript, stands between wheels.
		if (part.type === "results" || (part.type !== "calls" && !kinds.includes(part.type))) {
			merged.push(part);
			continue;
		}
		let wheel = merged.at(-1);
		if (wheel?.type !== "calls") {
			// After a result in place, the wheel is the row that waited there (`activity:<result>`), as a run of calls is.
			const key = !wheel
				? `activity:${after}`
				: part.type === "calls"
					? part.key
					: wheel.type === "results"
						? `activity:${wheel.key}`
						: `activity:${part.key}`;
			wheel = { type: "calls", key, steps: [], from: [], entries: [] };
			merged.push(wheel);
		}
		const from =
			part.type === "calls" ? part.from : responses.filter((response) => response.entryId === part.entryId);
		for (const response of from) if (!wheel.from.includes(response)) wheel.from.push(response);
		if (part.type === "calls") {
			wheel.steps.push(...part.steps);
			wheel.entries?.push(...part.steps.map((step): WheelEntry => ({ kind: "call", step })));
		} else
			wheel.entries?.push({
				kind: part.type,
				id: part.key,
				text: part.text,
				live: part.type === "thought" && part.live,
			});
	}
	// In the responses' order: the first and last time the wheel.
	for (const part of merged)
		if (part.type === "calls") part.from.sort((a, b) => responses.indexOf(a) - responses.indexOf(b));
	return merged;
}

/** A run's items, kept while its members and state are the same, so unchanged rows keep their identity. */
const runs = new WeakMap<
	Item,
	{ members: readonly Item[]; working: boolean; tools: ToolActivityTable; detail: Detail; items: ChatItem[] }
>();

/** The items made last, by key, for keeping the ones a rebuilt run shows the same (the newest `RECENT`). */
const recent = new Map<string, ChatItem>();
const RECENT = 2_000;

/** Whether two calls show the same: the same tool view, or one with the same state (a streaming call rebuilt). */
const sameTool = (one: ToolView, other: ToolView): boolean =>
	one === other ||
	(one.id === other.id &&
		one.name === other.name &&
		one.status === other.status &&
		one.output === other.output &&
		one.details === other.details &&
		one.durationMs === other.durationMs &&
		one.calls === other.calls &&
		one.images.length === other.images.length &&
		one.images.every((image, index) => image === other.images[index]) &&
		JSON.stringify(one.args) === JSON.stringify(other.args));

/** Whether two steps show the same: the same call in the same state. */
const sameStep = (step: Step, same: Step): boolean =>
	step.id === same.id && step.status === same.status && sameTool(step.tool, same.tool);

/** Whether two wheel entries (detail 1 and 2) show the same: the same step, or the same words in the same state. */
function sameEntry(entry: WheelEntry, same: WheelEntry): boolean {
	if (entry.kind === "call") return same.kind === "call" && sameStep(entry.step, same.step);
	return same.kind === entry.kind && same.id === entry.id && same.text === entry.text && same.live === entry.live;
}

const sameValue = (one: unknown, other: unknown): boolean =>
	one === other ||
	(Array.isArray(one) &&
		Array.isArray(other) &&
		one.length === other.length &&
		one.every((value, index) => {
			const that: unknown = other[index];
			if (value === that) return true;
			if (!value || !that || typeof value !== "object" || typeof that !== "object") return false;
			// Any list of a chat item: its members are told apart by the fields they have.
			// An entry on a wheel (detail 1 and 2).
			if ("kind" in value && "kind" in that) return sameEntry(value as WheelEntry, that as WheelEntry);
			// A step: the same call in the same state.
			if ("tool" in value && "tool" in that) return sameStep(value as Step, that as Step);
			if ("id" in value && "id" in that) return sameTool(value as ToolView, that as ToolView);
			return false;
		}));

/** Whether an item rebuilt shows the same as before: then the earlier object stays, and its row does not render. */
function sameItem(one: ChatItem, other: ChatItem): boolean {
	if (one.type !== other.type || one.key !== other.key) return false;
	const keys = Object.keys(one) as (keyof ChatItem)[];
	return (
		keys.length === Object.keys(other).length &&
		keys.every((key) => sameValue(one[key], other[key as keyof typeof other]))
	);
}

/**
 * Whether a run's own entries say it is not over: a response still streaming or one that asked for calls (the next
 * one has not come), or a call without its result.
 */
function unfinished(run: readonly Item[]): boolean {
	const last = run.findLast((item) => item.type === "assistant");
	if (!last || last.type !== "assistant") return false;
	return (
		last.streaming ||
		last.message.stopReason === "toolUse" ||
		last.tools.some((tool) => tool.status === "pending" || tool.status === "running")
	);
}

/**
 * The chat's items: the agent's responses between two people's messages (or markers and failures) become one run,
 * shown as its thinking, texts and runs of calls in order, its answer and its results. `working`: the agent is at it,
 * so the last run is live. `known`: whether `working` comes from the server's live state; until it does (the
 * transcript kept on this device), a last run whose entries say it is not over shows as live rather than finished.
 * `tools`: the tools' contributions, which say which calls made results for the person. `detail`: how much of a turn
 * shows in the transcript (settings.json `detail`).
 */
export function chatItems(
	items: readonly Item[],
	working: boolean,
	known: boolean,
	tools: ToolActivityTable,
	detail: Detail = DEFAULT_DETAIL,
): ChatItem[] {
	const result: ChatItem[] = [];
	let run: Item[] = [];
	let after = "start";
	const flush = (last: boolean) => {
		const live = last && (working || (!known && unfinished(run)));
		// Working before the first response: the activity row, waiting.
		if (!run.length) {
			if (live) result.push({ type: "activity", key: `activity:${after}`, steps: [], working: true });
			return;
		}
		const cached = runs.get(run[0]!);
		if (
			cached &&
			cached.working === live &&
			cached.tools === tools &&
			cached.detail === detail &&
			cached.members.length === run.length &&
			cached.members.every((item, index) => item === run[index])
		)
			result.push(...cached.items);
		else {
			// A member changed (a streaming delta, a result): the run's items are made again, and those that show the same
			// as before stay the same objects. Found by key: a streaming response is a new object at every delta.
			const made = runItems(run, live, after, tools, detail).map((item) => {
				const before = recent.get(item.key);
				const kept = before && sameItem(before, item) ? before : item;
				recent.delete(item.key);
				recent.set(item.key, kept);
				return kept;
			});
			for (const key of recent.keys()) {
				if (recent.size <= RECENT) break;
				recent.delete(key);
			}
			runs.set(run[0]!, { members: run, working: live, tools, detail, items: made });
			result.push(...made);
		}
		run = [];
	};
	for (const item of items) {
		if (item.type === "assistant" || item.type === "tool") {
			run.push(item);
			continue;
		}
		flush(false);
		result.push(item);
		after = item.key;
	}
	flush(true);
	return result;
}
