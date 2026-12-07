// The presentational layer of the transcript: the conversation pane and its rows (a person's message, a run of the
// agent's work, its notes and its answer), ported from the source app's web.tsx. The data wiring around it (routes,
// outbox, drafts, uploads, session screens) stayed behind: a wiring layer renders `ConversationPane` with the
// transcript's items and callbacks.

import { Button, Stack, Text } from "@earendil-works/elanor-react";
import { ArrowDownwardIcon, AutorenewIcon, CompressIcon, EditIcon } from "@nycode/p3/v1/web";
import {
	memo,
	type ReactNode,
	type Ref,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { PersonNameOf } from "../../transcript/contract.web.tsx";
import type { ChatItem, ToolActivityTable } from "../model/index.ts";
import {
	IconButton,
	Marker,
	Message,
	ScrollArea,
	SelectionMenu,
	tokenTime,
	useLoading,
	VirtualList,
	type VirtualListHandle,
} from "../ui/index.ts";
import { CaughtUpAt } from "./activity.tsx";
import styles from "./conversation/conversation.module.css";
import { ErrorNotice } from "./errors/error-detail.tsx";
import { useTouchOnly } from "./media.ts";
import { useRevealing } from "./reveal/reveal.ts";
import {
	ActionTip,
	type GapItem,
	ItemView,
	PersonNames,
	type Quoting,
	type Sender,
	SenderLine,
	sideOf,
} from "./transcript/rows.tsx";

export type { GapItem, Quoting } from "./transcript/rows.tsx";

const itemKey = (item: ChatItem): string => item.key;

/** A message waiting for its turn while the agent works: the server's queued input, or one on its way there. */
export type Queued = Sender & { readonly mode: string; readonly text: string };

/** A message of the conversation that stands in the transcript's place while it loads: its lines' lengths. */
type LoadingRow = { readonly from: "user" | "assistant"; readonly lines: readonly string[] };

/**
 * A conversation in its simplest shape, for the transcript's place while it loads: a question of one line, an answer
 * of a few, three times. The last rows are the ones in view (the transcript opens at its end), so it ends with an
 * answer.
 */
const LOADING_ROWS: readonly LoadingRow[] = [
	{ from: "user", lines: ["24ch"] },
	{ from: "assistant", lines: ["100%", "90%", "57%"] },
	{ from: "user", lines: ["44ch"] },
	{ from: "assistant", lines: ["100%", "96%", "88%", "41%"] },
	{ from: "user", lines: ["30ch"] },
	{ from: "assistant", lines: ["100%", "92%", "64%"] },
];

/**
 * The transcript while it loads: the shapes of a conversation (bubbles at the end side, a few lines of answer
 * between them), filling the room above the composer from its lower end, as the loaded transcript will.
 */
const TranscriptSkeleton = memo(function TranscriptSkeleton({ ref }: { ref?: Ref<HTMLOutputElement> }) {
	return (
		<output ref={ref} className={styles.loading} aria-label="Loading the conversation">
			{LOADING_ROWS.map((row, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: the rows are a fixed list.
				<div key={index} className={styles.row}>
					<Message.Skeleton from={row.from} paragraphs={[row.lines]} />
				</div>
			))}
		</output>
	);
});

/**
 * The model's request failed and is being tried again: when, counted down, and the error's own words. It is still
 * going on, so it is said where the answer will come, and goes when the request got through.
 */
function Retrying({ retry }: { retry: { readonly at: number; readonly error: string } }) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);
	const seconds = Math.ceil((retry.at - now) / 1000);
	const again = seconds > 0 ? `Trying again in ${seconds}s` : "Trying again…";
	return (
		<ErrorNotice text={retry.error} happened={again} lead={again} semantic="warning" active icon={AutorenewIcon} />
	);
}

/**
 * How long (ms) the button back to the end stays after it was pressed: until its press has played out (Elanor's
 * `movement.press` and `movement.release`).
 */
const toEndHold = (): number =>
	tokenTime("--semantic-transition-movement-press-duration") +
	tokenTime("--semantic-transition-movement-release-duration");

/** Where the skeleton stood in the transcript's area. */
type Place =
	| { readonly top: number; readonly left: number; readonly width: number; readonly height: number }
	| undefined;

/** How long the skeleton stays to fade out (ms): a little longer than its fade (`fade.content`, chat.module.css's `leaving`). */
const leaveTime = (): number => tokenTime("--semantic-transition-fade-content-duration", undefined, 300) + 100;

/** The open conversation: its title, and its transcript in a scroll area of its own. */
export const ConversationPane = memo(function ConversationPane({
	title,
	loading,
	empty,
	items,
	queued,
	compacting,
	working = false,
	resyncedAt,
	retrying,
	tools,
	reader,
	names,
	list,
	heights,
	detail,
	onDetail,
	quoting,
	onLoadEarlier,
	onFillGap,
	onRetry,
	onEditQueued,
	folding,
}: {
	/** For assistive technology: the conversation region is named by it. Not shown. */
	title: string;
	/** Nothing of the transcript is known yet. */
	loading: boolean;
	/** The transcript is known and has nothing. */
	empty: boolean;
	items: readonly ChatItem[];
	queued: readonly Queued[];
	/** The conversation's context is being summarized now. */
	compacting: boolean;
	/** The agent is at work: what it writes glides into view as it comes (VirtualList's `growing`). */
	working?: boolean;
	/** When the transcript was last taken whole (opened, the connection back): no glide for what came with it. */
	resyncedAt?: number | undefined;
	/** The model's request failed and is tried again: when (ms), and why. */
	retrying: { readonly at: number; readonly error: string } | undefined;
	tools: ToolActivityTable;
	/** Who is reading, their person id (`sideOf`); `undefined` while not known, or for an agent. */
	reader: string | undefined;
	/** People's names for the sender lines; a new function redraws the pane and every sender line. */
	names: PersonNameOf;
	list: RefObject<VirtualListHandle | null>;
	/** The rows' heights as measured, kept with the conversation: it is laid out at once as it was. */
	heights: Map<string, number>;
	/** The item more is showing about (its key), and what shows more about one. */
	detail?: string | undefined;
	onDetail?: ((key: string, step: string | undefined) => void) | undefined;
	/** Quotes an answer, or text selected in one, in the composer; absent where the reader may not write. */
	quoting?: Quoting | undefined;
	/** Loads the messages before the first loaded one; absent when there are none. */
	onLoadEarlier: (() => void) | undefined;
	onFillGap: (item: GapItem) => void;
	/**
	 * Asks the model again for the answer that did not come, offered on the last row when that is the error (absent:
	 * nothing to ask again, or something came after it).
	 */
	onRetry?: (() => void) | undefined;
	/**
	 * Takes one of the reader's queued messages out of the queue and back into the composer, to be edited (its key).
	 * Absent where the reader may not write.
	 */
	onEditQueued?: ((key: string) => void) | undefined;
	/** The queued messages on their way back to the composer (their keys): they fold away. */
	folding?: ReadonlySet<string> | undefined;
}) {
	// Words still coming in (`useReveal`) are part of the turn as the reader sees it.
	const revealing = useRevealing();
	// Whether the reader is at the transcript's end (the list says); away from it, a button takes them back.
	const [atEnd, setAtEnd] = useState(true);
	// Pressed, the button back to the end stays a moment before it goes (the end is reached at once): long enough to
	// be seen answering the press.
	const [holding, setHolding] = useState(false);
	useEffect(() => {
		if (!holding) return;
		const timer = setTimeout(() => setHolding(false), toEndHold());
		return () => clearTimeout(timer);
	}, [holding]);
	// The transcript arrives: the skeleton fades out where it stood, over the messages fading in. `stood` is that
	// place in the transcript's area, measured while the skeleton shows; `leaving` holds it for as long as the fade
	// lasts. The skeleton leaves from outside the scrolled content: the transcript opens at its end, and would take
	// it out of view.
	const area = useRef<HTMLDivElement>(null);
	const skeleton = useRef<HTMLOutputElement>(null);
	const stood = useRef<Place>(undefined);
	// The skeleton shows only for a transcript that has been loading for a moment: one read from this device, or
	// answered at once, just appears, with neither skeleton nor fade.
	const { waiting } = useLoading(loading);
	const [was, setWas] = useState(waiting);
	const [leaving, setLeaving] = useState<Place>();
	if (was !== waiting) {
		setWas(waiting);
		setLeaving(waiting ? undefined : stood.current);
	}
	useLayoutEffect(() => {
		if (!waiting || !area.current || !skeleton.current) return;
		const outer = area.current.getBoundingClientRect();
		const inner = skeleton.current.getBoundingClientRect();
		stood.current = {
			top: inner.top - outer.top,
			left: inner.left - outer.left,
			width: inner.width,
			height: inner.height,
		};
	});
	useEffect(() => {
		if (!leaving) return;
		const timer = setTimeout(() => setLeaving(undefined), leaveTime());
		return () => clearTimeout(timer);
	}, [leaving]);
	const drawItem = useCallback(
		(item: ChatItem, last: boolean) => (
			<div className={styles.row}>
				<ItemView
					item={item}
					tools={tools}
					reader={reader}
					open={item.key === detail}
					onDetail={onDetail}
					quoting={quoting}
					onFillGap={onFillGap}
					onRetry={last ? onRetry : undefined}
				/>
			</div>
		),
		[tools, reader, detail, onDetail, quoting, onFillGap, onRetry],
	);
	return (
		<AgentTextMenu>
			<ScrollArea.Root ref={area} className={styles.transcript}>
				<ScrollArea.Viewport className={styles.viewport} role="region" aria-label={title || "Conversation"}>
					{/* The column may be narrower than its longest word, which wraps. */}
					<ScrollArea.Content
						className={styles.column}
						data-loading={waiting ? "" : undefined}
						style={{ minWidth: 0 }}
					>
						<Stack gap="medium" align="stretch" className={waiting ? styles.filling : undefined}>
							{/* No heading: the conversation starts with its first message (the title is in the list). For
							    assistive technology the region says which conversation it is. */}
							{/* The messages' place while they load. */}
							{waiting && <TranscriptSkeleton ref={skeleton} />}
							{empty && <Text className={styles.muted}>No messages yet.</Text>}
							{/* Only the rows near what the reader sees are drawn, however long the conversation. Its wheels
						    roll only for what the reader sees happen. */}
							<CaughtUpAt.Provider value={resyncedAt}>
								<PersonNames.Provider value={names}>
									<VirtualList
										ref={list}
										className={leaving ? styles.arriving : undefined}
										items={items}
										itemKey={itemKey}
										heights={heights}
										followEnd
										growing={working || revealing}
										holdEnd={working || revealing}
										resyncedAt={resyncedAt}
										onEndChange={setAtEnd}
										onStartReached={onLoadEarlier}
										startPlaceholder={
											<div className={`${styles.row} ${styles.loadingEarlier}`}>
												<Text className={styles.marker}>Loading earlier messages…</Text>
											</div>
										}
										footer={
											<>
												{/* The marker the compaction will leave, already in its place and saying that it is going on. */}
												{compacting && (
													<div className={styles.row}>
														<Marker active>
															<CompressIcon />
															Compacting context…
														</Marker>
													</div>
												)}
												{/* Waiting for the run's next boundary: each on the side of whom it is from, as it will be. */}
												{queued.map((message) => {
													const side = sideOf(message, reader);
													return (
														<div
															key={message.key}
															className={`${styles.row} ${styles.queuedSlot}`}
															// Taken back to the composer: it folds away towards it before it goes
															// (`queuedSlot`).
															data-leaving={folding?.has(message.key) || undefined}
														>
															{/* The reader's own, with Edit to its left (`queuedRow`): taken back into the composer before the
															    run takes it, to be changed or deleted there. The message comes first for a screen reader. */}
															<div
																className={
																	side === "user" && onEditQueued
																		? styles.queuedRow
																		: styles.queuedMessage
																}
															>
																<Message.Root from={side} className={styles.queued}>
																	{side === "user" ? (
																		<Message.Meta>Queued ({message.mode})</Message.Meta>
																	) : (
																		<SenderLine sender={message} side={side} after="queued" />
																	)}
																	<Message.Body>{message.text}</Message.Body>
																</Message.Root>
																{side === "user" && onEditQueued && (
																	<div className={styles.queuedActions}>
																		<ActionTip label="Edit">
																			<IconButton
																				size="medium"
																				aria-label="Edit"
																				onClick={() => onEditQueued(message.key)}
																			>
																				<EditIcon />
																			</IconButton>
																		</ActionTip>
																	</div>
																)}
															</div>
														</div>
													);
												})}
												{retrying && (
													<div className={styles.row}>
														<Retrying retry={retrying} />
													</div>
												)}
											</>
										}
									>
										{drawItem}
									</VirtualList>
								</PersonNames.Provider>
							</CaughtUpAt.Provider>
						</Stack>
					</ScrollArea.Content>
				</ScrollArea.Viewport>
				{/* PORT: the installed Elanor's Scrollbar types do not declare `visibility` yet; passed by spread so the
				    runtime (which knows it) still gets it. */}
				<ScrollArea.Scrollbar {...{ visibility: "scrolling" }} className={styles.scrollbar}>
					<ScrollArea.Thumb />
				</ScrollArea.Scrollbar>
				{leaving && (
					<div className={styles.leaving} style={leaving} aria-hidden="true">
						<TranscriptSkeleton />
					</div>
				)}
				{/* Over the transcript's lower edge, in the middle of the column, while the reader is away from the end: back
			    to it, and to following the answer. Pressing it leaves the focus where it is (the composer: on a phone the
			    keyboard stays up). */}
				<div className={styles.toEnd} data-shown={atEnd && !holding ? undefined : ""}>
					<IconButton
						size="medium"
						hierarchy="secondary"
						aria-label="Scroll to the end"
						onPointerDown={(event) => event.preventDefault()}
						onClick={() => {
							setHolding(true);
							list.current?.scrollToEnd({ glide: true });
						}}
					>
						<ArrowDownwardIcon />
					</IconButton>
				</div>
				{quoting && <QuoteDock onQuote={quoting.selection} raised={!atEnd || holding} />}
			</ScrollArea.Root>
		</AgentTextMenu>
	);
});

/**
 * The menu of the agent's prose in the transcript (each text an `AgentText`, with its items), at a right click on it or
 * the keyboard's menu key, in place of the browser's. Off on a screen worked by touch alone, where the system's menu
 * stays the one at a long press (it has Copy), and quoting is the button docked over the transcript's lower edge
 * (`QuoteDock`).
 */
function AgentTextMenu({ children }: { children: ReactNode }) {
	return (
		<SelectionMenu.Root disabled={useTouchOnly()}>
			{children}
			<SelectionMenu.Portal>
				<SelectionMenu.Positioner>
					<SelectionMenu.Popup />
				</SelectionMenu.Positioner>
			</SelectionMenu.Portal>
		</SelectionMenu.Root>
	);
}

/**
 * On a screen worked by touch alone, the button quoting text selected in the agent's prose (`SelectionMenu.Bar`):
 * docked over the transcript's lower edge, in the middle of the column, where the button back to the end is, and
 * above that one while it shows (`raised`). Not by the selection: the system's menu goes above or below it as the
 * system decides, and would cover it.
 */
function QuoteDock({
	onQuote,
	raised,
}: {
	onQuote: (selection: SelectionMenu.SelectionMenuSelection) => void;
	raised: boolean;
}) {
	if (!useTouchOnly()) return null;
	return (
		<div className={styles.quoteDock} data-raised={raised ? "" : undefined}>
			<SelectionMenu.Bar>
				{(selection) => (
					// As a menu's item: the text's own colour, no icon (a tertiary button's is the link colour).
					<Button hierarchy="tertiary" className={styles.quoteButton} onClick={() => onQuote(selection)}>
						Quote selection
					</Button>
				)}
			</SelectionMenu.Bar>
		</div>
	);
}
