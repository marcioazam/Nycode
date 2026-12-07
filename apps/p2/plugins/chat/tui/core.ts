// The chat surface's wiring and state: the transcript view in its ScrollView, the dock with the pending area and
// Nycode's editor, the registries a facet reload redraws, and the sync of transcript, dock and indicator with the
// viewed conversation. The operations on it (sending, branching, interrupts) are in surface.ts.

import type { ConversationView, LiveState } from "@nycode/durable";
import { type Component, Container, ScrollView, Text, TruncatedText, truncateToWidth, VStack } from "@nycode/tui";
import { BACKGROUND_CONTEXT, FileIndex, followRegistry, live, liveWith, type Ref, statusOf } from "@p2/app/v1";
import {
	BashExecutionComponent,
	buildTranscript,
	CHAT_SURFACE,
	CompactionStatusIndicator,
	CustomEditor,
	type EntryDisplayOf,
	FileCompletionProvider,
	type FileSource,
	type Gap,
	gapKey,
	identityKey,
	lineText,
	type MarkdownTransformer,
	type OptimisticAdd,
	ordered,
	type Pages,
	pagesWatchable,
	RetryStatusIndicator,
	resolveToolRenderers,
	type StatusIndicator,
	shellAuthor,
	type ToolRendererResolver,
	type ToolRenderers,
	type ToolView,
	type Transcript,
	type TranscriptContext,
	type TranscriptStore,
	TranscriptView,
	type TuiEntryRenderer,
	TuiEntryRenderers,
	TuiMarkdownTransformers,
	type TuiRuntime,
	TuiScope,
	TuiToolRendererResolvers,
	TuiToolRenderers,
	transcriptOf,
	WorkingStatusIndicator,
} from "@p2/app/v1/tui";
import { Drafts } from "../../drafts/contract.ts";
import { type Session, Sessions } from "../../sessions/contract.ts";
import type { SessionTree } from "../../tree/contract.ts";
import {
	CHAT_PARTICIPANT,
	Chat,
	type ChatParticipant,
	type EntryDisplay,
	type ShellState,
	TranscriptEntries,
} from "../contract.ts";
import { formatSize, type LauncherUpload } from "./uploads.ts";

/** A message sent from here that the server does not show yet: in the transcript, or the queue while a run is busy. */
export type Outgoing = {
	readonly id: string;
	readonly text: string;
	readonly mode: "steer" | "followUp";
	readonly files: readonly LauncherUpload[];
};

/** No message in flight: one array, so a transcript rebuild sees "unchanged". */
const NO_OUTGOING: readonly Outgoing[] = [];

/** nycode: a second Ctrl+C within this window exits; a second Escape runs `doubleEscapeAction`. */
export const DOUBLE_CTRL_C_MS = 500;
export const DOUBLE_ESCAPE_MS = 500;

/** nycode-tui scrolls by painting the last frame's output again, without rendering: report each new scroll position. */
class TranscriptScrollView extends ScrollView {
	private laidOutTop = 0;
	onScrolled: (() => void) | undefined;

	override updateLayout(contentHeight: number, viewportHeight: number, requestRender: () => void): void {
		super.updateLayout(contentHeight, viewportHeight, requestRender);
		if (this.scrollTop === this.laidOutTop) return;
		this.laidOutTop = this.scrollTop;
		this.onScrolled?.();
	}
}

export abstract class ChatSurfaceCore {
	readonly [CHAT_SURFACE] = true as const;
	readonly runtime: TuiRuntime;
	readonly editor: CustomEditor;
	focus: CustomEditor;
	readonly transcript: TranscriptView;
	readonly scroll: ScrollView;
	protected readonly pending = new Container();
	protected readonly status = new Container();
	protected readonly input = new Container();
	protected readonly dock: VStack;
	/** The composer bar's chips (`composer:<plugin>` slots, the web's SlotList "composer"), one line under the editor. */
	protected readonly chips: Component = {
		render: (width) => {
			const theme = this.runtime.theme.current;
			const files = (this.identity ? this.attachments.get(this.identity) : undefined) ?? [];
			const parts = [
				...files.map((file) => theme.fg("accent", `[${lineText(file.name)} ${formatSize(file.size)}]`)),
				...this.runtime.slots("composer:").flatMap((surface) => surface.render(width)),
			];
			return parts.length ? [truncateToWidth(` ${parts.join("  ")}`, width)] : [];
		},
		invalidate: () => {},
	};
	/** Replies exist while a plugin allows them (chat-mode, in chat mode), as the web's `canReply`. */
	canReply = false;
	/** The agent's name to mention while chat mode is on (chat-mode's setting), offered first as `@name`. */
	mentionName = "Nycode";
	/** The message the next send answers. */
	replyTo: { entryId: number; name: string } | undefined;
	protected readonly readOnly = new Text("", 1, 0);
	protected scope: TuiScope | undefined;
	protected sessions: TuiScope;
	/** The viewed identity, `identityKey(session, conversation)`. */
	protected identity: string | undefined;
	protected session: string | undefined;
	protected conversation = 1;
	protected rows: readonly Session[] = [];
	/** Where the viewed conversation works (its agent's cwd: a subagent's own, else the session's). */
	protected get cwd(): string {
		const agent = this.view?.docs["nycode.agent"] as { cwd?: unknown } | undefined;
		return typeof agent?.cwd === "string" ? agent.cwd : (this.rows.find((row) => row.id === this.session)?.cwd ?? "");
	}
	protected ref: Ref<typeof Chat> | undefined;
	/** Messages in flight (`send`): shown at once, the editor already cleared; a refused one comes back to the editor. */
	protected outgoing: () => readonly Outgoing[] = () => NO_OUTGOING;
	protected sending: OptimisticAdd<Outgoing> | undefined;
	/** A `!cmd` in flight: its block shows as running before the server's state does. */
	protected starting: () => ShellState = () => null;
	protected start: OptimisticAdd<ShellState> | undefined;
	/** A `/compact` in flight: the compaction indicator shows before `nycode.live` does. */
	protected compacting: () => boolean = () => false;
	protected compactNow: OptimisticAdd<boolean> | undefined;
	/** The session catalog (`/fork`, `/clone`). */
	protected catalog: Ref<typeof Sessions>;
	/**
	 * The viewed session's branches (`/tree`), held from its first use until another session is viewed: a switch of
	 * the main conversation changes the view's identity but must not release it while `navigate` is in flight.
	 */
	protected tree: { session: string; scope: TuiScope; ref: Ref<typeof SessionTree> } | undefined;
	protected view: ConversationView | null | undefined;
	/** The conversation's user shell command while it runs (`Chat.liveShell`), and its component (the transcript tail). */
	protected liveShell: ShellState = null;
	protected shellView: { id: string; component: BashExecutionComponent } | undefined;
	/**
	 * The conversation's transcript (src/web/navigation/history.ts): entries that leave the view's window stay. Kept with the
	 * lingering Chat reference, so switching back to a conversation finds its pages loaded.
	 */
	protected transcriptStore: TranscriptStore | undefined;
	protected get pages(): Pages | undefined {
		return this.transcriptStore?.value;
	}
	/** Transcripts whose earlier page failed to load: reaching the top again does not ask again. */
	protected readonly earlierFailed = new WeakSet<TranscriptStore>();
	/** Gaps whose entries failed to load: showing them again does not ask again. */
	protected readonly gapsFailed = new WeakSet<Gap>();
	protected current: Transcript | undefined;
	protected synced: unknown[] = [];
	protected disposed = false;
	protected lastCtrlC = 0;
	protected lastEscape = 0;
	protected indicator: StatusIndicator | undefined;
	protected indicatorKey = "";
	protected toolRenderers: ReadonlyMap<string, ToolRenderers> = new Map();
	protected resolvers: ReadonlyMap<string, ToolRendererResolver> = new Map();
	protected entryRenderers: ReadonlyMap<string, TuiEntryRenderer> = new Map();
	protected transformers: MarkdownTransformer[] = [];
	protected displays: ReadonlyMap<string, (data: unknown) => EntryDisplay | undefined> = new Map();
	protected readonly display: EntryDisplayOf = (kind, data) => this.displays.get(kind)?.(data);
	protected stops: (() => void)[] = [];
	/** Uploaded attachments (P9) waiting for the next send, by identity; added only by the launcher's uploads. */
	readonly attachments = new Map<string, LauncherUpload[]>();
	/** The viewed conversation's file index once live (P7b). */
	protected files: Ref<typeof FileIndex> | undefined;

	constructor(runtime: TuiRuntime) {
		this.runtime = runtime;
		const surface = this;
		const ctx: TranscriptContext = {
			get theme() {
				return runtime.theme;
			},
			keyText: (id) => runtime.ctx.keyText(id),
			requestRender: () => runtime.tui.requestRender(),
			get cwd() {
				return surface.cwd;
			},
			get markdownTransformers() {
				return surface.transformers;
			},
			get settings() {
				return runtime.ctx.settings;
			},
			toolRenderers: (name) =>
				resolveToolRenderers(name, surface.resolvers, surface.toolRenderers, runtime.ctx.settings),
			get entryRenderers() {
				return surface.entryRenderers;
			},
		};
		this.transcript = new TranscriptView(
			ctx,
			{ expanded: runtime.expandedTools, showThinking: runtime.showThinking },
			{ render: (width) => runtime.header.render(width), invalidate: () => runtime.header.invalidate() },
		);
		const scroll = new TranscriptScrollView(this.transcript, {
			follow: "end",
			primary: true,
			overscroll: "chain",
			scrollbar: "auto",
			scrollbarTrackStyle: (text) => runtime.theme.current.fg("scrollbarTrack", text),
			scrollbarThumbStyle: (text) => runtime.theme.current.fg("scrollbarThumb", text),
		});
		scroll.onScrolled = () => this.transcript.viewportChanged();
		this.scroll = scroll;
		this.transcript.attach(this.scroll);
		this.transcript.onTop = () => this.loadEarlier();
		this.transcript.onVisibleGap = (item) => this.fillGap(item.gap);
		this.transcript.onMissingAnchor = (anchor) => {
			// A position in older history: page towards it while there is more.
			const items = this.pages?.view.items ?? [];
			const oldest = items.find((item) => item.kind === "entry");
			const older = oldest === undefined || (anchor.entryId ?? 0) < oldest.entry.id;
			if (anchor.entryId === undefined || items[0]?.kind !== "earlier" || !older)
				return this.pages?.loadingEarlier === true;
			this.loadEarlier();
			return true;
		};
		this.editor = new CustomEditor(runtime.tui, runtime.ctx, { paddingX: 1 });
		this.focus = this.editor;
		this.editor.onChange = () => {
			if (this.identity) runtime.drafts.set(this.identity, this.editor.getExpandedText());
			this.syncBorder();
		};
		this.editor.setAutocompleteProvider(
			new FileCompletionProvider(
				runtime.ctx.commands.autocomplete,
				() => this.fileSource(),
				(text) => {
					if (runtime.notices.at(-1)?.text !== text) runtime.notify(text);
				},
				// Chat mode: `@nycode` (or the agent's name there) mentions the agent; offered first while chat mode is on.
				() => (this.canReply ? this.mentionName : undefined),
			),
		);
		// Editor clears before onSubmit: restore until admission succeeds, including failed/offline sends.
		this.editor.onSubmit = (text) => {
			// Nycode's bash mode: `!cmd` runs a command whose output joins the context, `!!cmd` one that stays out of it.
			const bang = /^\s*(!!?)\s*([\s\S]*)$/.exec(text);
			if (bang?.[2]?.trim()) {
				this.editor.setText(text);
				this.shell(bang[2].trim(), bang[1] === "!");
				return;
			}
			if (text.trimStart().startsWith("/")) {
				if (runtime.ctx.commands.runSlash(text)) return;
				// A known command that does not apply here (not connected yet, a guest, ...) is not sent as a message.
				const name = /^\/(\S+)/.exec(text.trimStart())?.[1];
				if (name && runtime.ctx.commands.list().some((item) => item.slash === name)) {
					this.editor.setText(text);
					runtime.notify(`/${name} is not available here`, "warning");
					return;
				}
				// A prompt template or /skill: (10.8) is expanded on the session worker, then sent as Nycode does.
				if (name && runtime.ctx.commands.expandable(name)) {
					this.editor.setText(text);
					void runtime.ctx.commands.expand(text.trimStart()).then((expanded) => {
						if (this.editor.getText() === text) this.editor.setText(expanded);
						this.send("steer");
					});
					return;
				}
			}
			this.editor.setText(text);
			this.send("steer");
		};
		this.input.addChild(this.editor);
		this.dock = new VStack([
			{ component: this.pending, shrink: 1, minSize: 0 },
			{ component: this.status, shrink: 1, minSize: 0 },
			{ component: this.input, shrink: 1, minSize: 1 },
			{ component: this.chips, shrink: 1, minSize: 0 },
		]);
		const registries = runtime.host;
		this.stops.push(
			followRegistry(registries, TuiToolRenderers, (table) => {
				this.toolRenderers = table;
				this.renderersChanged();
			}),
			followRegistry(registries, TuiToolRendererResolvers, (table) => {
				this.resolvers = table;
				this.renderersChanged();
			}),
			followRegistry(registries, TuiEntryRenderers, (table) => {
				this.entryRenderers = table;
				this.renderersChanged();
			}),
			followRegistry(registries, TuiMarkdownTransformers, (table) => {
				this.transformers = ordered(table);
				this.renderersChanged();
			}),
			followRegistry(registries, TranscriptEntries, (table) => {
				this.displays = table;
				this.renderersChanged();
			}),
		);
		// The session's cwd: tool paths display relative to it.
		this.sessions = new TuiScope(runtime);
		this.catalog = this.sessions.watch(Sessions, {}, (ref, follow) => {
			const viewer = liveWith(ref, "sessions");
			if (viewer)
				follow(viewer.sessions, (rows) => {
					this.rows = rows;
				});
		});
		// Resolvers read plugin settings (`ToolRendererResolver`): a change there draws every card again.
		let pluginSettings = JSON.stringify(runtime.ctx.settings.plugins ?? {});
		const changed = (): void => {
			const next = JSON.stringify(runtime.ctx.settings.plugins ?? {});
			if (next !== pluginSettings) {
				pluginSettings = next;
				this.renderersChanged();
			}
			this.update();
		};
		runtime.listeners.add(changed);
		this.stops.push(() => runtime.listeners.delete(changed));
	}

	/** The editor's submits (`shell` and `send`) are the operations subclass's (surface.ts); only its instances exist. */
	abstract shell(command: string, includeInContext: boolean): void;
	abstract send(mode: "steer" | "followUp"): void;

	/** Renderer contributions changed (facet reload): rebuild every component with the new tables. */
	protected renderersChanged(): void {
		this.transcript.reset();
		this.synced = [];
		this.sync();
		this.runtime.tui.requestRender();
	}

	layout(): { body: Component; dock: Component } {
		return { body: this.scroll, dock: this.dock };
	}

	/** Keeps the reading position of the viewed conversation in the runtime (identity switches and reloads). */
	saveState(): void {
		if (!this.identity) return;
		const anchor = this.transcript.anchor();
		if (anchor) this.runtime.anchors.set(this.identity, anchor);
		else this.runtime.anchors.delete(this.identity);
	}

	/** Runtime state changed: switch identity if needed, then sync transcript, dock and indicator. */
	protected update(): void {
		const runtime = this.runtime;
		const identity = runtime.identity;
		if (identity !== this.identity) this.switchTo(identity);
		this.transcript.setState({ expanded: runtime.expandedTools, showThinking: runtime.showThinking });
		this.sync();
	}

	protected switchTo(identity: string | undefined): void {
		const runtime = this.runtime;
		this.saveState();
		this.scope?.dispose();
		this.scope = undefined;
		this.ref = undefined;
		this.outgoing = () => NO_OUTGOING;
		this.sending = undefined;
		this.starting = () => null;
		this.start = undefined;
		this.compacting = () => false;
		this.compactNow = undefined;
		this.view = undefined;
		this.transcriptStore = undefined;
		this.files = undefined;
		this.current = undefined;
		this.liveShell = null;
		this.synced = [];
		this.replyTo = undefined;
		this.transcript.reset();
		this.identity = identity;
		this.session = runtime.session;
		this.conversation = runtime.conversation;
		this.editor.setText(identity ? (runtime.drafts.get(identity) ?? "") : "");
		this.transcript.restore(identity ? runtime.anchors.get(identity) : undefined);
		if (!identity || !this.session) return;
		const session = this.session;
		const conversation = this.conversation;
		const scope = new TuiScope(runtime);
		this.scope = scope;
		[this.outgoing, this.sending] = scope.optimistic(
			(): readonly Outgoing[] => NO_OUTGOING,
			(list, message: Outgoing) => [...list, message],
		);
		[this.starting, this.start] = scope.optimistic((): ShellState => null);
		[this.compacting, this.compactNow] = scope.optimistic(() => false);
		this.ref = scope.watch(Chat, { session, conversation }, (ref, follow) => {
			follow(ref.view, (view) => {
				if (view !== undefined) this.view = view;
			});
			follow(ref.liveShell, (shell) => {
				this.liveShell = shell ?? null;
			});
			// Every view is merged into the transcript; it is released with the reference.
			const store = transcriptOf(runtime.host, identityKey(session, conversation), {
				view: ref.view,
				entries: (query) => ref.entries(query, BACKGROUND_CONTEXT),
			});
			this.transcriptStore = store;
			follow(pagesWatchable(store), () => {});
			if (liveWith(ref, ...CHAT_PARTICIPANT)) this.holdWriterParts(scope, session, conversation);
		});
		// Who may write is known before the conversation is live (the role, a guest's grant): no wait for it.
		if (runtime.role === "owner" || runtime.guestMode() === "full")
			this.holdWriterParts(scope, session, conversation);
	}

	/**
	 * What a writer of the conversation holds besides it: its drafts withdrawn by others (claimed back into the editor)
	 * and its file index (`@` and Tab completion). Once per view.
	 */
	protected holdWriterParts(scope: TuiScope, session: string, conversation: number): void {
		if (this.files) return;
		scope.watch(Drafts, { session, conversation }, (drafts, subscribe) => {
			subscribe(drafts.drafts, (items) => {
				if (items?.length)
					this.runtime.perform(
						drafts
							.claim({ ids: items.map((item) => item.id) }, BACKGROUND_CONTEXT)
							.then(({ texts }) => this.restore(identityKey(session, conversation), texts)),
					);
			});
		});
		this.files = scope.watch(FileIndex, { session, conversation }, () => {});
	}

	protected fileSource(): FileSource | undefined {
		const ref = live(this.files);
		return (
			ref && {
				complete: (args) => ref.complete(args, BACKGROUND_CONTEXT),
				list: (args) => ref.list(args, BACKGROUND_CONTEXT),
			}
		);
	}

	/** Finished calls of a tool in the loaded transcript, oldest first (`/downloads` lists send_file's). */
	toolViews(name: string): ToolView[] {
		return (this.current?.items ?? []).flatMap((item) =>
			(item.type === "assistant" ? item.tools : item.type === "tool" ? [item.tool] : []).filter(
				(tool) => tool.name === name && tool.status === "done",
			),
		);
	}

	/** The latest answer's text (Nycode's /copy and Ctrl+X): the last assistant message's text parts. */
	lastAssistantText(): string | undefined {
		const item = this.current?.items.findLast((entry) => entry.type === "assistant" && !entry.streaming);
		if (item?.type !== "assistant") return undefined;
		const text = item.message.content
			.flatMap((part) => (part.type === "text" ? [part.text] : []))
			.join("\n\n")
			.trim();
		return text || undefined;
	}

	/** Whether this visitor can edit the editor here (a live participant). */
	get editable(): boolean {
		return this.participant() !== undefined;
	}

	protected participant(): ChatParticipant | undefined {
		return liveWith(this.ref, ...CHAT_PARTICIPANT);
	}

	/** Whether the reference is live without the participant's members (a viewer). */
	protected get readOnlyView(): boolean {
		return this.ref !== undefined && statusOf(this.ref) === "live" && this.participant() === undefined;
	}

	protected sync(): void {
		const ref = this.ref;
		const view = this.view;
		const pages = this.pages;
		const outgoing = this.outgoing();
		const inputs = [pages, outgoing, this.displays, this.toolRenderers, this.resolvers, this.entryRenderers];
		if (inputs.length !== this.synced.length || inputs.some((input, index) => input !== this.synced[index])) {
			this.synced = inputs;
			this.current = pages ? this.withOutgoing(buildTranscript(pages.view, this.display, pages.filling)) : undefined;
			const entries = (pages?.view.items ?? []).flatMap((item) => (item.kind === "entry" ? [item.entry] : []));
			this.transcript.sync(this.current, entries);
		}
		this.transcript.empty = !this.session
			? "No session selected."
			: view === undefined
				? "Loading conversation…"
				: view === null
					? "This conversation is not available."
					: "";
		const theme = this.runtime.theme;
		const participant = this.participant() !== undefined;
		this.syncBorder();
		this.syncShell();
		this.syncPending(participant);
		this.syncIndicator(participant);
		this.input.clear();
		if (participant) this.input.addChild(this.editor);
		else {
			this.readOnly.setText(
				theme.current.fg(
					"muted",
					!this.session
						? `${this.runtime.ctx.keyText("p2.sessions") || "/sessions"} to choose a session`
						: ref !== undefined && statusOf(ref) === "live"
							? // The web's read-only bar: a view-only guest sees under which name it joined.
								this.runtime.role === "guest" && this.runtime.grant
								? `Joined as ${lineText(this.runtime.grant.name).slice(0, 40)} (unverified) · read-only`
								: "Read-only conversation"
							: "Connecting conversation…",
				),
			);
			this.input.addChild(this.readOnly);
		}
	}

	/** nycode: the thinking level's border color, or the bash mode color while the text starts with `!`. */
	protected syncBorder(): void {
		const theme = this.runtime.theme;
		const level = this.current?.agent.thinkingLevel ?? "off";
		const bash = this.participant() !== undefined && this.editor.getText().trimStart().startsWith("!");
		this.editor.borderColor = (text) =>
			bash ? theme.current.getBashModeBorderColor()(text) : theme.current.getThinkingBorderColor(level)(text);
	}

	/** The running command as Nycode's bash execution component at the end of the transcript. */
	protected syncShell(): void {
		const live = this.shownShell;
		if (!live) {
			this.shellView?.component.dispose();
			this.shellView = undefined;
			this.transcript.tail = undefined;
			return;
		}
		if (this.shellView?.id !== live.id) {
			this.shellView?.component.dispose();
			const component = new BashExecutionComponent(live.command, this.runtime.ctx, {
				excludeFromContext: !live.includeInContext,
				by: shellAuthor(live.author),
				...(live.running ? { tui: this.runtime.tui } : {}),
			});
			this.shellView = { id: live.id, component };
		}
		const component = this.shellView.component;
		component.setExpanded(this.runtime.expandedTools);
		component.setOutput(live.output, live.truncated);
		if (!live.running)
			component.setComplete(live.exitCode, live.cancelled, {
				truncated: live.truncated,
				...(live.error === undefined ? {} : { error: live.error }),
			});
		this.transcript.tail = component;
	}

	/** The transcript with the messages in flight: at its end while idle, else in the queue (`syncPending`). */
	protected withOutgoing(transcript: Transcript): Transcript {
		const outgoing = this.outgoing();
		if (!outgoing.length || transcript.busy) return transcript;
		const author = this.ownAuthor();
		const items = outgoing.map((message) => ({
			type: "user" as const,
			key: `outgoing-${message.id}`,
			text: message.text,
			images: [],
			files: message.files.map((file) => file.name),
			author: { ...author, id: "" },
		}));
		return { ...transcript, items: [...transcript.items, ...items] };
	}

	/** Who the server will record as this visitor (for messages and commands shown before it does). */
	protected ownAuthor(): { kind: "owner" | "guest"; name: string } {
		return this.runtime.role === "guest"
			? { kind: "guest", name: this.runtime.grant?.name ?? "Guest" }
			: { kind: "owner", name: "Owner" };
	}

	/** The running command as shown: the server's, else one just started from here. */
	protected get shownShell(): ShellState {
		return this.liveShell ?? this.starting();
	}

	/** Queued inputs (coding-agent's pending messages area). */
	protected syncPending(participant: boolean): void {
		const theme = this.runtime.theme.current;
		this.pending.clear();
		const queued = this.current?.queued ?? [];
		// Messages in flight while a run is busy wait in the queue, as the server will place them; before the transcript
		// arrived (the conversation still connecting) they show here too.
		const outgoing = !this.current || this.current.busy ? this.outgoing() : NO_OUTGOING;
		const replying = this.canReply ? this.replyTo : undefined;
		if (queued.length === 0 && outgoing.length === 0 && !replying) return;
		this.pending.addChild(new Text("", 0, 0));
		if (replying)
			this.pending.addChild(
				new TruncatedText(theme.fg("accent", `↪ Replying to ${lineText(replying.name)} · /reply cancels`), 1, 0),
			);
		const label = (mode: string) => (!this.current ? "Sending" : mode === "followUp" ? "Follow-up" : "Steering");
		for (const input of [...queued, ...outgoing])
			this.pending.addChild(
				new TruncatedText(theme.fg("dim", `${label(input.mode)}: ${lineText(input.text)}`), 1, 0),
			);
		if (queued.length && participant) {
			const hint = this.runtime.ctx.keyText("app.message.dequeue");
			if (hint)
				this.pending.addChild(new TruncatedText(theme.fg("dim", `↳ ${hint} to edit your queued messages`), 1, 0));
		}
	}

	/** DTUI `#syncStatus`: retry, compaction, running tool or working, from `nycode.live`. */
	protected syncIndicator(participant: boolean): void {
		const ctx = this.runtime.ctx;
		const tui = this.runtime.tui;
		const live = this.view?.docs["nycode.live"] as unknown as LiveState | undefined;
		const generation = live?.generation;
		// A `/compact` in flight shows as a manual compaction until `nycode.live` has it.
		const compaction =
			live?.compactions?.[0] ??
			(this.compacting() ? { trigger: "manual" as const, attempt: 1, retry: undefined } : undefined);
		const running = live?.tools?.find((slot) => slot.status === "running");
		const abort = `(${ctx.keyText("app.interrupt")} to abort)`;
		let key = "";
		let create: (() => StatusIndicator) | undefined;
		if (generation?.retry !== undefined) {
			const retry = generation.retry;
			key = `retry:${generation.attempt}:${retry.at}`;
			create = () => new RetryStatusIndicator(tui, ctx, generation.attempt, retry.at, lineText(retry.error));
		} else if (generation?.deferred !== undefined) {
			key = "deferred";
			create = () => new WorkingStatusIndicator(tui, ctx, "Waiting for deferred response...");
		} else if (compaction !== undefined) {
			key = `compaction:${compaction.trigger}:${compaction.retry ? compaction.attempt : ""}`;
			create = () =>
				new CompactionStatusIndicator(
					tui,
					ctx,
					compaction.trigger,
					compaction.retry ? compaction.attempt : undefined,
				);
		} else if (running !== undefined) {
			key = `tool:${running.name}`;
			create = () => new WorkingStatusIndicator(tui, ctx, `Running ${lineText(running.name)}... ${abort}`);
		} else if (live?.run !== undefined) {
			key = "working";
			create = () => new WorkingStatusIndicator(tui, ctx, `Working... ${abort}`);
		}
		key = `${key}:${participant}`;
		if (key !== this.indicatorKey) {
			this.indicatorKey = key;
			this.indicator?.dispose();
			this.indicator = create?.();
		}
		this.editor.setWorkingStatusIndicator(participant ? this.indicator : undefined);
		this.status.clear();
		// Viewers have no editor border: the indicator gets its own line.
		if (!participant && this.indicator) this.status.addChild(this.indicator);
	}

	protected restore(identity: string, texts: string[]): void {
		if (!texts.length) return;
		const draft = [...texts, this.runtime.drafts.get(identity) ?? ""].filter(Boolean).join("\n\n");
		this.runtime.drafts.set(identity, draft);
		if (!this.disposed && this.identity === identity) this.editor.setText(draft);
		this.runtime.changed();
	}

	protected loadEarlier(): void {
		const ref = this.ref;
		const store = this.transcriptStore;
		if (ref === undefined || statusOf(ref) !== "live" || !store || this.earlierFailed.has(store)) return;
		this.runtime.perform(
			(async () => {
				try {
					await store.loadEarlier();
				} catch (error) {
					// No retry loop from the top of the transcript: scrolling there again does not ask again.
					this.earlierFailed.add(store);
					throw error;
				} finally {
					this.runtime.changed();
				}
			})(),
		);
	}

	/** Loads a gap's missing entries while it is in view; a failed load is not retried for that gap. */
	protected fillGap(gap: Gap): void {
		const ref = this.ref;
		const store = this.transcriptStore;
		if (
			ref === undefined ||
			statusOf(ref) !== "live" ||
			!store ||
			this.gapsFailed.has(gap) ||
			store.value?.filling.has(gapKey(gap))
		)
			return;
		this.runtime.perform(
			(async () => {
				try {
					await store.fillGap(gap);
				} catch (error) {
					this.gapsFailed.add(gap);
					throw error;
				} finally {
					this.runtime.changed();
				}
			})(),
		);
	}

	/** Context terms for command `when` expressions (section 6.3). */
	*contexts(): Iterable<string> {
		if (this.current?.working) yield "busy";
		if (this.current?.compactions.length) yield "compacting";
		if (!this.participant()) return;
		yield "participant";
		yield "editorFocused";
		if (!this.editor.getText()) yield "editorEmpty";
		if (this.editor.isShowingAutocomplete()) yield "autocomplete";
		if (this.canReply) yield "canReply";
		if (this.identity && this.attachments.get(this.identity)?.length) yield "attachments";
	}

	/** The editor keeps input while the conversation connects (a reload, a reconnect); read-only views drop it. */
	handleInput(data: string): void {
		if (!this.readOnlyView) this.editor.handleInput(data);
	}

	/** Without the fullscreen layout (tests): transcript, dock. */
	render(width: number): string[] {
		return [...this.transcript.render(width), ...this.dock.render(width)];
	}

	invalidate(): void {
		this.transcript.invalidate();
		this.editor.invalidate();
	}

	dispose(): void {
		this.disposed = true;
		this.saveState();
		for (const stop of this.stops.splice(0)) stop();
		this.indicator?.dispose();
		this.shellView?.component.dispose();
		this.transcript.dispose();
		this.sessions.dispose();
		this.tree?.scope.dispose();
		this.scope?.dispose();
	}
}
