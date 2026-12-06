// One transcript row and the prose inside it: people's messages, runs of work, notes, answers, markers and gaps.

import { Button, CopyButton, Heading, Stack } from "@earendil-works/elanor-react";
import {
	CompressIcon,
	MoveUpIcon,
	ReplyIcon,
	RestartAltIcon,
	SmartToyIcon,
	StopCircleIcon,
	WarningIcon,
} from "@nycode/p3/v1/web";
import { createContext, memo, type ReactElement, type Ref, useContext, useLayoutEffect, useRef, useState } from "react";
import type { PersonNameOf } from "../../../transcript/contract.web.tsx";
import type { ChatItem, Item, ToolActivityTable } from "../../model/index.ts";
import {
	IconButton,
	Markdown,
	type MarkdownComponents,
	Marker,
	Message,
	Notice,
	SelectionMenu,
	Tooltip,
} from "../../ui/index.ts";
import { ActivityRow } from "../activity.tsx";
import styles from "../conversation/conversation.module.css";
import { ErrorNotice } from "../errors/error-detail.tsx";
import { useTouchOnly } from "../media.ts";
import { messageParts } from "../quotes/quote-text.ts";
import { QuoteReference } from "../quotes/quotes.tsx";
import { MessageImages, ResultsView } from "../results/results.tsx";
import { useReveal } from "../reveal/reveal.ts";

/** An answer to quote: its row's key (which names it) and its text. */
type QuotedAnswer = { readonly key: string; readonly text: string };

/** The composer's quoting actions, provided by the wiring layer (session-view.tsx). */
export type Quoting = {
	/** A finished answer, quoted whole. */
	readonly answer: (answer: QuotedAnswer) => void;
	/** Markdown, quoted in the text. */
	readonly text: (markdown: string) => void;
	/** Text selected in the agent's prose, quoted in the text as Markdown, its code fenced. */
	readonly selection: (selection: SelectionMenu.SelectionMenuSelection) => void;
};

/**
 * Markdown in a message: a message is a part of the page, below its title, so `#` is a second-level heading, and
 * headings are small (an answer is not a document).
 */
const HEADING_LEVELS = [2, 3, 4, 5, 6, 6] as const;
const HEADING_SIZES = [4, 5, 6, 6, 6, 6] as const;
const messageMarkdown: Partial<MarkdownComponents> = {
	heading: ({ depth, children }) => (
		<Heading level={HEADING_LEVELS[depth - 1] ?? 6} size={HEADING_SIZES[depth - 1] ?? 6}>
			{children}
		</Heading>
	),
};

export type GapItem = Extract<ChatItem, { type: "gap" }>;

type AnswerItem = Extract<ChatItem, { type: "answer" }>;

/** What an icon button below a message does, in a tooltip over it: the same for each of them. */
export function ActionTip({ label, children }: { label: string; children: ReactElement }) {
	// On a touch screen no tooltip: it came at the tap and stayed after it.
	if (useTouchOnly()) return children;
	return (
		<Tooltip.Root>
			<Tooltip.Trigger delay={300} render={children} />
			<Tooltip.Portal>
				<Tooltip.Positioner side="top">
					<Tooltip.Popup>{label}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/**
 * A press on an action of a message's foot leaves the focus where it is (the composer: on a phone the keyboard stays
 * up, which a copy closed), and the button does not keep it, nor look pressed after it. Both the pointer's press and
 * the mouse's: iOS moves the focus at the mouse event it makes after a tap, which a pointer's leaves alone.
 */
const keepFocus = (event: { preventDefault(): void }): void => event.preventDefault();

/** The icon of each point from which a conversation is different (a marker). */
const MARKER_ICONS = { compaction: CompressIcon, reset: RestartAltIcon } as const;

/** What a subagent's message is, beside its name: nothing for its report, which is what one expects of it. */
const AGENT_INTENTS = { answered: "", failed: "failed", question: "question", note: "note" } as const;

/** Who a message said to the model is from, as its item says: a person, another agent, or neither (a tool's input). */
export type Sender = {
	readonly key: string;
	readonly author?: Extract<Item, { type: "user" }>["author"];
	readonly agent?: Extract<Item, { type: "user" }>["agent"];
	readonly peer?: Extract<Item, { type: "user" }>["peer"];
};

/**
 * Whose a message is, as its reader sees it: the reader's own (`user`, at the end side, alone there), another
 * person's (`other`) or another agent's (`agent`, also a tool's input that names no one), both at the start side.
 * `reader`: the reader's person id; while not known, every person's message is the reader's. A message sent from
 * this page (`outgoing-…`) is always the reader's.
 */
export function sideOf(sender: Sender, reader: string | undefined): "user" | "other" | "agent" {
	if (sender.key.startsWith("outgoing-")) return "user";
	if (sender.agent || sender.peer || !sender.author) return "agent";
	// p2's `owner` and `guest` authors reach p3 only as `EARLIER_INPUT`, an input placed before authors were recorded:
	// the reader's own.
	if (sender.author.kind !== "person") return "user";
	return reader === undefined || sender.author.id === reader ? "user" : "other";
}

const NO_NAMES: PersonNameOf = () => undefined;

/** The names of the people writing in the conversation, for its sender lines (`ConversationPane` provides them). */
export const PersonNames = createContext<PersonNameOf>(NO_NAMES);

/** Whose a message that is not the reader's is, above it: an agent after a robot as small as the letters. */
export function SenderLine({ sender, side, after }: { sender: Sender; side: "other" | "agent"; after?: string }) {
	const names = useContext(PersonNames);
	const author = sender.author;
	const name =
		side === "other"
			? ((author?.kind === "person" ? names(author.id) : author?.name) ?? "Someone")
			: sender.agent
				? [sender.agent.from.name, AGENT_INTENTS[sender.agent.intent]].filter(Boolean).join(" · ")
				: sender.peer?.title || "Agent";
	return (
		// One line: another session's title may be long.
		<Message.Meta className={styles.sender}>
			{side === "agent" && <SmartToyIcon size="1.25em" aria-label="Agent" />}
			<span>{after ? `${name} · ${after}` : name}</span>
		</Message.Meta>
	);
}

/** One item of the chat: a person's message, a run of the agent's work (a wheel), its notes and its answer. */
const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const dayInYear = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

/**
 * When a message was sent, as the transcript shows it: the time of day; before today also the day ("Yesterday", a
 * weekday within the week, else the date, with the year when it is another).
 */
function sentAt(at: number | undefined): { label: string; dateTime: string } | undefined {
	if (at === undefined || !Number.isFinite(at) || at <= 0) return undefined;
	const date = new Date(at);
	const time = clock.format(date);
	const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
	const days = Math.round((start(new Date()) - start(date)) / 86_400_000);
	const label =
		days <= 0
			? time
			: days === 1
				? `Yesterday ${time}`
				: days < 7
					? `${weekday.format(date)} ${time}`
					: `${(date.getFullYear() === new Date().getFullYear() ? day : dayInYear).format(date)}, ${time}`;
	return { label, dateTime: date.toISOString() };
}

/**
 * The turn's last text, and how the answer ended if not by being finished: stopped by the reader, cut off at the
 * model's limit, or with an error (the provider's own words as the detail).
 *
 * A turn with nothing but its answer (`alone`) has it where the wheel waited for it: the wheel's height is kept for
 * it, and it grows past that as it is written, so nothing below moves when one replaces the other. Arriving while it
 * is written, the answer fades in over the wheel fading out, instead of the one being swapped for the other.
 */
function AnswerView({
	item,
	tools,
	onRetry,
	quoting,
}: {
	item: AnswerItem;
	tools: ToolActivityTable;
	/** Asks the model again, when the answer ended in an error and nothing came after it. */
	onRetry?: (() => void) | undefined;
	/** Quotes the answer, or text in it, in the composer; absent where the reader may not write. */
	quoting?: Quoting | undefined;
}) {
	// As if written there, word by word, while it comes in (`useReveal`); what follows it (how it ended, its foot)
	// waits for its last word.
	const words = useRef<HTMLElement>(null);
	const { shown, done } = useReveal(item.key, item.text, item.streaming, words);
	const ended = item.streaming || !done ? undefined : item.message.stopReason;
	const failed = ended === "error" || Boolean(item.message.errorMessage);
	// Written and finished: not while it is written, nor a turn that was stopped, cut off or failed, nor one without
	// words.
	const finished =
		ended !== undefined && ended !== "aborted" && ended !== "length" && !failed && item.text.trim() !== "";
	// The wheel it replaces is on screen until this commit: the answer came while the reader watched.
	const [handover] = useState(() => item.alone !== undefined && waiting.has(item.alone));
	return (
		<div className={item.alone !== undefined ? styles.alone : undefined} data-handover={handover ? "" : undefined}>
			{handover && (
				<div className={styles.handover} aria-hidden="true">
					<ActivityRow item={WAITING} tools={tools} />
				</div>
			)}
			<Stack gap="small" align="stretch">
				{shown && (
					<AgentText
						ref={words}
						text={shown}
						answer={finished ? { key: item.key, text: item.text } : undefined}
						quoting={quoting}
						className={item.alone !== undefined ? styles.aloneText : undefined}
					/>
				)}
				<AnswerEnding item={item} ended={ended} failed={failed} onRetry={onRetry} />
			</Stack>
			{finished && <AnswerFoot item={item} onQuote={quoting?.answer} />}
		</div>
	);
}

/** How an answer ended if not by being finished: stopped by the reader, cut off at the model's limit, or failed. */
function AnswerEnding({
	item,
	ended,
	failed,
	onRetry,
}: {
	item: AnswerItem;
	/** Why it ended, once it is written; `undefined` while it is. */
	ended: AnswerItem["message"]["stopReason"] | undefined;
	/** It ended with an error, or carries one. */
	failed: boolean;
	onRetry: (() => void) | undefined;
}) {
	if (ended === "aborted")
		return (
			// As far from the words above it as from what comes after it (`stopped`): a line between the two, not the
			// words' last line. With no words above it, where the wheel's line was (`stoppedAlone`).
			<Notice.Root
				variant="line"
				className={`${styles.notice} ${
					item.text.trim() ? styles.stopped : item.alone !== undefined ? styles.stoppedAlone : ""
				}`}
			>
				<StopCircleIcon />
				<Notice.Title>Stopped</Notice.Title>
			</Notice.Root>
		);
	if (ended === "length")
		return (
			<Notice.Root semantic="warning">
				<WarningIcon />
				<Notice.Trigger>The answer was cut off</Notice.Trigger>
				<Notice.Panel>
					<p>It reached the longest answer the model can give. Ask it to go on.</p>
				</Notice.Panel>
			</Notice.Root>
		);
	if (!failed) return null;
	return (
		<ErrorNotice
			text={item.message.errorMessage}
			happened="The answer ended with an error"
			lead={item.tries ? `Failed after ${item.tries} tries` : undefined}
			onRetry={onRetry}
		/>
	);
}

/**
 * Below an answer the agent wrote and finished, one line: what can be done with it (copy its Markdown, reply quoting
 * it), each saying so in a tooltip, and when it was sent.
 */
function AnswerFoot({
	item,
	onQuote,
}: {
	item: AnswerItem;
	/** Quotes the answer in the composer; absent where the reader may not write. */
	onQuote: ((answer: QuotedAnswer) => void) | undefined;
}) {
	const time = sentAt(item.message.timestamp);
	return (
		<Message.Foot className={styles.answerFoot}>
			<Message.Actions>
				{/* Named for the answer: a code block in it has a copy button of its own. */}
				<ActionTip label="Copy answer">
					<CopyButton
						value={item.text}
						aria-label="Copy answer"
						onPointerDown={keepFocus}
						onMouseDown={keepFocus}
						copiedLabel="Copied"
						// Without Elanor's `title`: the tooltip says it, and both showed at once.
						render={(props) => <IconButton {...props} hierarchy="quiet" title={undefined} />}
					/>
				</ActionTip>
				{onQuote && (
					<ActionTip label="Reply with quote">
						<IconButton
							hierarchy="quiet"
							aria-label="Reply with quote"
							onPointerDown={keepFocus}
							onMouseDown={keepFocus}
							onClick={() => onQuote({ key: item.key, text: item.text })}
						>
							<ReplyIcon />
						</IconButton>
					</ActionTip>
				)}
			</Message.Actions>
			{time && (
				<Message.Time className={styles.answerTime} dateTime={time.dateTime}>
					{time.label}
				</Message.Time>
			)}
		</Message.Foot>
	);
}

/**
 * What the agent wrote between its calls. It was the answer while it was written (the turn's last text then), and
 * goes on coming in where that left off (`useReveal`).
 */
function NoteView({ item, quoting }: { item: Extract<ChatItem, { type: "text" }>; quoting: Quoting | undefined }) {
	const words = useRef<HTMLElement>(null);
	const { shown } = useReveal(item.key, item.text, false, words);
	return <AgentText ref={words} text={shown} answer={undefined} quoting={quoting} />;
}

/**
 * The agent's own prose (an answer, or a note between its steps), with a menu of its own at a right click on it
 * (`AgentTextMenu` around the transcript): for the text selected in it, or for all of it.
 */
function AgentText({
	ref,
	text,
	answer,
	quoting,
	className,
}: {
	ref: Ref<HTMLElement>;
	/** Its Markdown, as shown. */
	text: string;
	/** The finished answer it is, which the menu copies and quotes as the row below it does; else a text. */
	answer: QuotedAnswer | undefined;
	quoting: Quoting | undefined;
	className?: string | undefined;
}) {
	return (
		<SelectionMenu.Trigger
			render={<Message.Root ref={ref} from="assistant" className={className} />}
			items={(selection) => <AgentTextItems selection={selection} text={text} answer={answer} quoting={quoting} />}
		>
			<Markdown text={text} components={messageMarkdown} breaks />
		</SelectionMenu.Trigger>
	);
}

/**
 * The menu's items for the agent's prose, each with its icon after its words, the icons of the row below an answer.
 * With a selection in it: Copy it (as the browser's Copy does) and Quote it. Without one, for all of it, saying so:
 * a finished answer has the row's own actions, with the row's names (Copy answer copies its Markdown; Reply with
 * quote quotes it, a long one as a chip); any other text (a note) is copied as its Markdown and quoted in the text.
 * Quote only where the reader may write. Copying gives no word of its own, as the browser's Copy gives none.
 */
function AgentTextItems({
	selection,
	text,
	answer,
	quoting,
}: {
	selection: SelectionMenu.SelectionMenuSelection | undefined;
	text: string;
	answer: QuotedAnswer | undefined;
	quoting: Quoting | undefined;
}) {
	// Copied, the menu closes; not copied, it stays (the item's promise rejects) and says so on the item, which tries
	// again, as Elanor's copy button says so on itself. The selection stays for the keyboard's copy.
	const [copyFailed, setCopyFailed] = useState(false);
	const copy = selection
		? { label: "Copy", what: selection }
		: { label: answer ? "Copy answer" : "Copy text", what: { text } };
	const quote =
		quoting &&
		(selection
			? { label: "Quote", run: () => quoting.selection(selection) }
			: answer
				? { label: "Reply with quote", run: () => quoting.answer(answer) }
				: { label: "Quote text", run: () => quoting.text(text) });
	return (
		<>
			<SelectionMenu.Item
				onClick={() =>
					SelectionMenu.copy(copy.what).catch((error: unknown) => {
						setCopyFailed(true);
						throw error;
					})
				}
			>
				{copyFailed ? "Could not copy. Try again" : copy.label}
			</SelectionMenu.Item>
			{quote && (
				// Once the menu has gone: the composer takes the focus, which the open menu keeps to itself.
				<SelectionMenu.Item afterClose={quote.run}>{quote.label}</SelectionMenu.Item>
			)}
		</>
	);
}

/** The keys of the wheels on screen that wait for a run's first step (`AnswerView` takes the place of one). */
const waiting = new Set<string>();

/** Keeps `key` in `waiting` while the caller is on screen (`undefined`: nothing). */
function useWaiting(key: string | undefined): void {
	useLayoutEffect(() => {
		if (key === undefined) return;
		waiting.add(key);
		return () => {
			waiting.delete(key);
		};
	}, [key]);
}

/** The wheel of a run before its first step, as it stood until its answer came (`AnswerView`). */
const WAITING: Extract<ChatItem, { type: "activity" }> = {
	type: "activity",
	key: "waiting",
	steps: [],
	working: true,
};

export const ItemView = memo(function ItemView({
	item,
	tools,
	reader,
	open = false,
	onDetail,
	quoting,
	onFillGap,
	onRetry,
}: {
	item: ChatItem;
	tools: ToolActivityTable;
	/** Asks the model again for an answer that did not come: given to the transcript's last row only. */
	onRetry?: (() => void) | undefined;
	/** More about this item is showing beside or over the conversation. */
	open?: boolean;
	/** Shows more about an item (a run of work), by its key; again for the one showing, closes it. */
	onDetail?: ((key: string, step: string | undefined) => void) | undefined;
	/** Quotes the agent's prose, or text in it, in the composer; absent where the reader may not write. */
	quoting?: Quoting | undefined;
	/** Who is reading, their person id (`sideOf`): their own messages are at the end side, unnamed. */
	reader: string | undefined;
	onFillGap: (item: GapItem) => void;
}) {
	useWaiting(item.type === "activity" && item.working && item.steps.length === 0 ? item.key : undefined);
	switch (item.type) {
		case "user": {
			// The reader's own message at the end side; anyone else's (another person's, another agent's: a subagent's
			// report or question, another session's message) at the start side, saying whose it is.
			const side = sideOf(item, reader);
			// Its quotes as references to what it answers (quotes.tsx), not as an article's blockquotes.
			const parts = messageParts(item.text);
			const quoted = parts.some((part) => part.kind === "quote") ? parts : undefined;
			return (
				<Message.Root from={side} time={sentAt(item.at)}>
					{side !== "user" && <SenderLine sender={item} side={side} />}
					{/* Pictures first, as chat apps have them: the text ends the bubble, where its time is. */}
					{item.images.length > 0 && <MessageImages images={item.images} />}
					{!quoted ? (
						<Markdown text={item.text} components={messageMarkdown} breaks />
					) : (
						quoted.map((part, index) =>
							part.kind === "text" ? (
								// biome-ignore lint/suspicious/noArrayIndexKey: a message's parts do not change.
								<Markdown key={index} text={part.text} components={messageMarkdown} breaks />
							) : (
								// biome-ignore lint/suspicious/noArrayIndexKey: a message's parts do not change.
								<QuoteReference key={index} text={part.text} />
							),
						)
					)}
					{item.files.length > 0 && <Message.Meta>{item.files.join(", ")}</Message.Meta>}
					{/* What the page says about a message of its own: it is not sent yet. */}
					{item.note && <Message.Meta>{item.note}</Message.Meta>}
				</Message.Root>
			);
		}
		// The agent's thinking and tool calls between its texts: a wheel.
		case "activity":
			return (
				<ActivityRow
					item={item}
					tools={tools}
					open={open}
					onOpen={onDetail ? (step) => onDetail(item.key, step) : undefined}
				/>
			);
		// What the agent wrote between its calls.
		case "text":
			return <NoteView item={item} quoting={quoting} />;
		// The turn's last text, and how the answer ended if not by being finished: stopped by the reader, cut off at the
		// model's limit, or with an error (the provider's own words as the detail).
		case "answer":
			return <AnswerView item={item} tools={tools} onRetry={onRetry} quoting={quoting} />;
		// A turn that got no answer, or a compaction that failed: in the error's own words when it has any (a
		// compaction's after "Compaction failed", since the words alone would read as the turn's), else what happened.
		case "failure":
			return (
				<ErrorNotice
					text={item.error}
					happened={item.title}
					lead={item.title === "Compaction failed" ? item.title : undefined}
					note={item.detail}
					onRetry={item.title === "Compaction failed" ? undefined : onRetry}
				/>
			);
		// A point from which the conversation is different (its context was summarized, a new one began): a line
		// across it that says so. What the model was given there (the summary, a handoff note) is not shown.
		case "marker": {
			// Shell commands are left out of the transcript (`inWebTranscript`); one that came through anyway shows
			// nothing.
			if (item.kind === "shell") return null;
			// A new context that was given a note to start from is a handoff: the work goes on in it. One without is a
			// fresh start.
			const handoff = item.kind === "reset" && Boolean(item.detail);
			const Icon = handoff ? MoveUpIcon : MARKER_ICONS[item.kind];
			return (
				<Marker>
					<Icon />
					{handoff ? "Context handed off" : item.label}
				</Marker>
			);
		}
		case "gap":
			return (
				<Button hierarchy="tertiary" pending={item.loading} onClick={() => onFillGap(item)}>
					Load missing messages
				</Button>
			);
		// What tools made for the person (an artifact, a sent file): their cards.
		case "results":
			return <ResultsView item={item} tools={tools} />;
		// Thinking outside the wheels is not shown yet.
		case "thought":
			return null;
	}
});
