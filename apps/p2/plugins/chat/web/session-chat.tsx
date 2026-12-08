// The conversation screen: the viewed session's transcript with its composer, the sheets behind the top bar (cwd,
// cost, the subagent's), and the wiring of the conversation's outbox (web/outbox.ts) and branching.

import { BACKGROUND_CONTEXT, grantMode, liveWith, plainReferences, whenLive } from "@p2/app/v1";
import {
	BranchFrom,
	buildTranscript,
	CloseIcon,
	CostPanel,
	closeLayers,
	conversationKey,
	conversationRoute,
	DownIcon,
	ErrorToast,
	errorText,
	FillGap,
	forgetSession,
	type Gap,
	keep,
	keepSessions,
	keptSizes,
	Messages,
	type ModelChoice,
	NEW_SESSION,
	OneShotAgents,
	OpenConversation,
	OpenTerminal,
	OpenWorkspaceFile,
	openLayer,
	ReplyTo,
	RevealEntry,
	revealEntry,
	revealRequest,
	rowEstimates,
	SessionId,
	SessionStats,
	Sheet,
	SlotList,
	StopIcon,
	ToolActivities,
	ToolActivityContext,
	takeReveal,
	transcriptRows,
	useChatScroll,
	useCommandRouteTarget,
	useComposerState,
	useConnected,
	useFileCompletion,
	useHost,
	useNavigation,
	useObject,
	useOptimisticCall,
	useOwner,
	useReadable,
	useRegistry,
	useSheet,
	useStatus,
	WorkingDirectory,
} from "@p2/app/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DirectoryPicker } from "../../envs/contract.web.tsx";
import { SESSIONS_OWNER } from "../../sessions/contract.ts";
import { SessionMetrics, WorkerControl } from "../../status/contract.ts";
import { conversationLocation, SubagentControl } from "../../subagents/contract.ts";
import { SessionTree } from "../../tree/contract.ts";
import { configure } from "../commands/commands.tsx";
import { CHAT_PARTICIPANT, Chat, ChatCosts, TranscriptEntries } from "../contract.ts";
import { thinkingLevelOf } from "../models/model-choice.ts";
import { useModelScreen } from "../models/model-screens.ts";
import { attachingOf, type SendChoice } from "./composer.tsx";
import { useChatScreen, useFrame } from "./frame.tsx";
import {
	useDetail,
	useKept,
	useModelResources,
	usePageObjects,
	useRestoredDrafts,
	useTranscriptPages,
	viewTarget,
} from "./hooks.ts";
import { joinDraft, useChatOutbox } from "./outbox.ts";
import { ModelControls, RunningAgents, TopBar } from "./topbar.tsx";

function SessionChat({ sessionId, conversationId }: { sessionId: string; conversationId: number }) {
	const nav = useNavigation();
	const openConversation = useCallback(
		(conversation: number) => {
			void nav.push(conversationRoute(nav.route, sessionId, conversation));
		},
		[nav, sessionId],
	);
	const openWorkspaceFile = useCallback(
		(path: string, line?: number) => {
			const current = nav.route;
			void nav.push({
				...current,
				workspace: {
					...(current.workspace ?? { tab: "files", directory: "" }),
					file: { path, view: "file", line },
				},
			});
		},
		[nav],
	);
	// The terminal panel where it is open (the workspace's tab), else below the chat.
	const openTerminal = useCallback(
		(terminalId: string) => {
			const current = nav.route;
			void nav.push(
				current.workspace?.tab === "terminal"
					? { ...current, workspace: { ...current.workspace, terminal: terminalId, startTerminal: undefined } }
					: { ...current, terminal: terminalId, startTerminal: undefined },
			);
		},
		[nav],
	);
	const connected = useConnected();
	const host = useHost();
	const objects = usePageObjects();
	// The catalog as the owner or a guest sees it (`worker` is a session worker's).
	const sessions = liveWith(objects.sessions, "sessions");
	const listed = useReadable(sessions?.sessions);
	const session = listed?.find((entry) => entry.id === sessionId);
	// A session archived or removed elsewhere while viewed: the new-session screen replaces it, and the toast says why
	// (Nycode Mobile's attach errors). Archiving from this view navigates first, so it never shows here.
	const { setError: toast } = useComposerState();
	useEffect(() => {
		const current = nav.route;
		if (listed && (!session || session.archivedAt !== null) && current.session === sessionId) {
			// What this device kept of a session the server no longer has goes with it (an archived one stays).
			if (!session) void forgetSession(sessionId);
			toast(session ? "Session is archived" : "Session not found");
			void nav.replace(NEW_SESSION, current);
		}
	}, [listed, session, nav, sessionId, toast]);
	// Who this browser is, as the server last said: kept while reconnecting (`useOwner`), so the composer stays.
	const { access } = objects;
	const liveGrant = useReadable(liveWith(access, "grant")?.grant);
	const owner = useOwner();
	const lastGrant = useRef(liveGrant);
	// Taken while the object is live, a removed grant (null) included.
	if (useStatus(access) === "live") lastGrant.current = liveGrant;
	const grant = owner ? undefined : lastGrant.current;
	const { fail } = useComposerState();
	const [resources, setDefault] = useModelResources(fail);
	const subagents = liveWith(objects.subagents, "children");
	const children = useReadable(subagents?.children);
	const child = children?.[sessionId]?.find((entry) => entry.conversationId === conversationId);
	// A code mode script's one-shot agent: read-only, opened from the script's tool card.
	const oneShot = child?.kind === "agent";
	const target = viewTarget(session, conversationId, child);
	useCommandRouteTarget(target);
	// Where the viewed conversation works: a subagent may have its own location (e.g. a git worktree, or another machine).
	const viewLocation = conversationLocation(session, child);
	const viewCwd = viewLocation?.cwd;
	const oneShots = useMemo(
		() =>
			new Map(
				(children?.[sessionId] ?? []).flatMap((agent) =>
					agent.kind === "agent" && agent.callId ? [[agent.callId, agent.conversationId] as const] : [],
				),
			),
		[children, sessionId],
	);
	// Only subagents and the main conversation are shown: an earlier `/tree` branch (another device switched, or a link
	// from before) and unknown conversations open the main one.
	const main = session?.main;
	useEffect(() => {
		const current = nav.route;
		if (
			children &&
			main !== undefined &&
			conversationId !== main &&
			!child &&
			current.session === sessionId &&
			current.conversation === conversationId
		)
			void nav.replace(conversationRoute(current, sessionId, main), current);
	}, [children, child, conversationId, main, nav, sessionId]);
	const workers = liveWith(objects.status, "statuses");
	const worker = useReadable(workers?.statuses)?.[sessionId];
	const workerError = worker?.error;
	// The session's other agents that run while its main conversation shows (the main one's own work is in its transcript).
	const busyAgents = worker?.busy;
	const runningAgents = useMemo(
		() =>
			main === conversationId && busyAgents?.length
				? (children?.[sessionId] ?? []).filter((agent) => busyAgents.includes(agent.conversationId))
				: [],
		[main, conversationId, busyAgents, children, sessionId],
	);
	const [activationError, setActivationError] = useState<string>();
	const failure = workerError ?? activationError;
	// A rejected reference is released rather than repeatedly asking a broken worker to start. Chat lingers
	// (`CLIENT_LINGER`): switching to a subagent and back finds this conversation still held, its pages still loaded.
	const chat = useObject(Chat, failure ? undefined : { session: sessionId, conversation: conversationId });
	useEffect(() => {
		let current = true;
		void (chat ? whenLive(chat) : Promise.resolve()).catch((reason: unknown) => {
			if (current) setActivationError(errorText(reason));
		});
		return () => {
			current = false;
		};
	}, [chat]);
	const control = useObject(WorkerControl, owner ? { session: sessionId } : undefined);
	const [retrying, setRetrying] = useState(false);
	const retry = async (): Promise<void> => {
		if (!control || retrying) return;
		setRetrying(true);
		try {
			await control.restart(BACKGROUND_CONTEXT);
			setActivationError(undefined);
		} catch (reason) {
			setActivationError(errorText(reason));
		} finally {
			setRetrying(false);
		}
	};
	const status = useStatus(chat);
	const liveView = useReadable(chat?.view);
	// The conversation as kept on this device (the owner's; conversation-cache.ts): shown until the live view arrives.
	const cacheKey = `${sessionId}#${conversationId}`;
	const kept = useKept(cacheKey, owner);
	// Sessions the server no longer has (deleted elsewhere) are not kept on this device either.
	useEffect(() => {
		if (owner && listed) void keepSessions(new Set(listed.map((entry) => entry.id)));
	}, [owner, listed]);
	// The window as the server or this device has it (its newest entries); the transcript holds more (`pages`).
	const view = liveView ?? kept?.view;
	// The members only a participant has (send, stop, queue edits, configure).
	const writer = liveWith(chat, ...CHAT_PARTICIPANT);
	const participant = writer !== undefined;
	// Who may write decides what shows (as Nycode Mobile's `canWrite`), not whether the chat object is live yet: during a
	// load, a cold start or a reconnect the composer stays and only Send waits.
	const canWrite = owner || grantMode(grant, sessionId) === "full";
	// Held with the view, not once the subagent list names the child: Archive works right after load.
	const subagentControl = useObject(SubagentControl, canWrite ? { session: sessionId } : undefined);
	// The sheet's Archive and Restore flip at the tap.
	const [archived, archive] = useOptimisticCall(child?.archived ?? false, (_, next: boolean) => next, fail);
	const composer = useComposerState();
	const {
		draft,
		setDraft,
		setError,
		files,
		setFiles,
		restoreFiles,
		viewer,
		stopped,
		setStopped,
		replyTo,
		setReplyTo,
		canReply,
		mentionName,
		focus,
	} = composer;
	// `/tree` from a message (docs/tree.md): the owner, in the main conversation. A reference of its own, as the switch
	// reaches the session row (whose `main` moves this view) before its result; a user message's text fills the composer.
	const branchFrom = useCallback(
		(entry: number) => {
			const held = host.hold(SessionTree, { session: sessionId }, BACKGROUND_CONTEXT);
			whenLive(held)
				.then(() => {
					const tree = liveWith(held);
					if (!tree) throw new Error("Only the owner branches the session");
					return tree.navigate({ entry }, BACKGROUND_CONTEXT);
				})
				.then(({ conversation, text }) => {
					if (text !== null) setDraft(text);
					void nav.replace(conversationRoute(nav.route, sessionId, conversation));
				})
				.catch((reason: unknown) => setError(errorText(reason)))
				.finally(() => held.release());
		},
		[host, nav, sessionId, setDraft, setError],
	);
	const canBranch = owner && conversationId === session?.main;
	// Replies exist while a plugin allows them here (chat-mode, in chat mode); the reply action fills the composer.
	const startReply = useCallback(
		(target: { entryId: number; name: string }) => {
			setReplyTo(target);
			focus();
		},
		[setReplyTo, focus],
	);
	// Kept while reconnecting, as the composer is (`canWrite`).
	const replying = canWrite && canReply ? replyTo : undefined;
	// `@`/Tab file completion for participants; in chat mode (`canReply`) the agent's mention (`@nycode`) is offered first.
	const { composer: composerRef } = useFrame();
	const fileCompletion = useFileCompletion(
		composerRef,
		setDraft,
		canWrite ? { session: sessionId, conversation: conversationId } : undefined,
		{ mention: canReply ? mentionName : undefined },
	);
	const metrics = useObject(SessionMetrics, { session: sessionId, viewer });
	const clients = useReadable(metrics?.clients) ?? 0;
	const usage = useReadable(metrics?.usage) ?? undefined;
	const cwdSheet = useSheet("cwd");
	const costSheet = useSheet("cost");
	const agentSheet = useSheet("subagent");
	/**
	 * Restored text goes into the composer, which takes the focus, as in Nycode Mobile; sending it again is a new message
	 * (each send has its own request ID). Stop and others' withdrawals put it before the draft, a queue edit after.
	 */
	const restore = useCallback(
		(texts: readonly string[], after = false) => {
			if (!texts.length) return;
			setDraft((current) => (after ? joinDraft(current, ...texts) : joinDraft(...texts, current)));
			focus();
		},
		[setDraft, focus],
	);
	// Who may write is known before the chat object is live (`canWrite`): drafts hold at once.
	useRestoredDrafts(sessionId, conversationId, canWrite, restore, fail);
	const [pages, transcriptStore] = useTranscriptPages(cacheKey, chat);
	// What this device kept starts the transcript; the live view is merged into it when it continues it.
	useEffect(() => {
		if (kept && transcriptStore) transcriptStore.seed(kept.view);
	}, [kept, transcriptStore]);
	// The live state is kept for the next start (a second after it settles, or when the page is hidden); older pages
	// arriving are a change too.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `pages` changes when pages arrive; read at write time.
	useEffect(() => {
		const store = transcriptStore;
		if (!owner || !liveView || !store?.value) return;
		keep(cacheKey, () => ({ view: store.value!.view, sizes: [...keptSizes(cacheKey)] }));
	}, [owner, liveView, pages, transcriptStore, cacheKey]);
	// Plugins show their own display-only entry kinds (chat-mode's chat messages) as people's messages.
	const entryKinds = useRegistry(TranscriptEntries);
	const display = useCallback((kind: string, data: unknown) => entryKinds.get(kind)?.(data), [entryKinds]);
	const transcript = useMemo(
		() => (pages ? buildTranscript(pages.view, display, pages.filling) : undefined),
		[pages, display],
	);
	const stats = useReadable(chat?.stats) ?? undefined;
	const newestEntry = view?.entries.at(-1)?.id ?? 0;
	const busy = transcript?.busy ?? false;
	const live = connected && status === "live" && writer !== undefined;
	// The author the server will record, as the transcript last showed it: the outgoing message looks the same.
	const author = useMemo(() => {
		const own = transcript?.items.findLast(
			(item) =>
				item.type === "user" &&
				item.author !== undefined &&
				(owner ? item.author.kind === "owner" : item.author.kind === "guest" && item.author.name === grant?.name),
		);
		return own?.type === "user" ? own.author : undefined;
	}, [transcript, owner, grant]);
	const { outbox, shown, serverQueued, pendingQueued, send, sendInBranch, stop } = useChatOutbox({
		sessionId,
		conversationId,
		host,
		nav,
		writer,
		live,
		busy,
		transcript,
		newestEntry,
		author,
		owner,
		draft,
		files,
		replying,
		canWrite,
		fail,
		restore,
		restoreFiles,
		setDraft,
		setFiles,
		setReplyTo,
		setError,
		setStopped,
	});
	/** Pages earlier entries into the transcript (Nycode Mobile's `loadOlder`). */
	const loadEarlier = async () => {
		try {
			await transcriptStore?.loadEarlier();
		} catch (reason) {
			setError(errorText(reason));
		}
	};
	/** Loads the missing entries of a gap, a page at a time. */
	const fillGap = useCallback(
		(gap: Gap) => {
			transcriptStore?.fillGap(gap).catch((reason: unknown) => setError(errorText(reason)));
		},
		[transcriptStore, setError],
	);
	/** Loads entries until `entryId` is shown (a quoted message, a search hit); false when it is not here. */
	const reveal = useCallback(
		async (entryId: number): Promise<boolean> => {
			if (!transcriptStore) return false;
			try {
				return await transcriptStore.loadThrough(entryId);
			} catch (reason) {
				setError(errorText(reason));
				return false;
			}
		},
		[transcriptStore, setError],
	);
	// A search hit opened this conversation at one of its messages.
	const revealRequests = useSyncExternalStore(revealRequest.subscribe, revealRequest.count);
	const loaded = pages !== undefined;
	useEffect(() => {
		const entryId = revealRequests >= 0 ? takeReveal(sessionId, conversationId, loaded) : undefined;
		if (entryId !== undefined) void revealEntry(entryId, reveal);
	}, [sessionId, conversationId, loaded, reveal, revealRequests]);
	const agentModel = transcript?.agent.model;
	const contextWindow = resources?.models.find(
		(entry) => entry.provider === agentModel?.provider && entry.modelId === agentModel?.modelId,
	)?.contextWindow;
	// Until the live view arrives (the kept copy shows), whether the agent works is not known yet.
	const known = liveView !== undefined;
	// How tools' calls show: contributed by the plugins that own them.
	const tools = useRegistry(ToolActivities);
	// How much of a turn the transcript shows (settings.json `detail`, the owner's; guests see the default).
	const detail = useDetail(resources);
	const rows = useMemo(
		// Anything else: the default (`transcriptRows`' `DEFAULT_DETAIL`).
		() => (shown ? transcriptRows(shown.items, tools, shown.working, known, detail) : undefined),
		[shown, tools, known, detail],
	);
	const follow = useChatScroll({
		cache: `${sessionId}#${conversationId}`,
		...(rows ? { rows } : {}),
		estimates: rowEstimates,
		...(transcript && pages
			? { history: { more: transcript.earlier, loading: pages.loadingEarlier, size: transcript.items.length } }
			: {}),
		onEarlier: () => void loadEarlier(),
	});
	const attaching = attachingOf(composer);
	// Once earlier pages were loaded, the transcript's top edge marks the conversation's start.
	const first = pages?.view.items.find((item) => item.kind === "entry");
	const paged = (first?.kind === "entry" ? first.entry.id : Number.POSITIVE_INFINITY) < (view?.entries[0]?.id ?? 0);
	const earlier = transcript?.earlier ? (pages?.loadingEarlier ? "loading" : "more") : paged ? "start" : undefined;
	// The chip and the picker show a model change at once; the conversation's state replaces it with the answer.
	const [choice, chooseModel] = useOptimisticCall<ModelChoice | undefined, ModelChoice>(
		session
			? {
					model: agentModel ?? session.model,
					thinkingLevel: transcript?.agent.thinkingLevel ?? thinkingLevelOf(session.thinkingLevel),
				}
			: undefined,
		(_, next) => next,
		fail,
	);
	// A move is long work (a job): the top bar says "Moving…" from the tap until the job is done; a refused move
	// (a busy session) shows as a failed operation in the sidebar.
	const operations = useReadable(liveWith(sessions, ...SESSIONS_OWNER)?.operations);
	const moveRunning =
		operations?.some(
			(operation) =>
				operation.phase === "running" && operation.kind === "relocate" && operation.session === sessionId,
		) ?? false;
	const [moving, relocate] = useOptimisticCall(moveRunning, () => true, fail);
	// A clone or fork into this session whose files are still being copied: nothing is sent until its worker runs.
	const copyTarget =
		operations?.some((operation) => operation.phase === "running" && operation.target === sessionId) ?? false;
	// A move of this session the worker refused (busy) or that failed: said in the toast once; the sidebar row keeps it
	// until dismissed.
	const failedMove = operations?.find(
		(operation) => operation.phase === "failed" && operation.kind === "relocate" && operation.session === sessionId,
	);
	const failedMoveText = failedMove?.phase === "failed" ? `Move failed: ${failedMove.error}` : undefined;
	useEffect(() => {
		if (failedMoveText) toast(failedMoveText);
	}, [failedMoveText, toast]);
	// Removed queued inputs leave the queue at once.
	const [queued, dequeue] = useOptimisticCall(
		serverQueued,
		(items, submissionId: number) => items.filter((item) => item.id !== submissionId),
		fail,
	);
	// Idle, the other way to send is a new branch: the owner, in the main conversation, once it has entries. While a
	// run is busy, Send steers it and the other way queues a follow-up.
	const branchable = canBranch && known && newestEntry > 0;
	const branching = useMemo(
		() => (canBranch ? { from: branchFrom, end: newestEntry } : undefined),
		[canBranch, branchFrom, newestEntry],
	);
	const sends: { send: SendChoice; alternate?: SendChoice } = busy
		? {
				send: { label: "Steer", run: () => send("steer") },
				alternate: { label: "Follow up", run: () => send("followUp") },
			}
		: {
				send: { label: "Send", run: () => send("steer") },
				...(branchable ? { alternate: { label: "Send in a new branch", run: sendInBranch } } : {}),
			};
	// The menu's model pages and commands change the model through here, so the footer shows it at once; before the
	// chat is live the change goes through a hold of its own.
	useModelScreen(owner ? target : undefined, choice, {
		choose: (next) =>
			chooseModel(next, () =>
				writer ? writer.configure(next, BACKGROUND_CONTEXT) : configure(host, sessionId, conversationId, next),
			),
		makeDefault: () => {
			if (choice) setDefault(choice);
		},
	});
	const modelControl = owner ? (
		<ModelControls resources={resources} choice={choice} target={target} onDefault={setDefault} />
	) : (
		<span className="model-control static">{grant?.name} · guest</span>
	);
	const footer = (
		<SessionStats
			usage={usage}
			cacheUsage={stats?.latestAssistantUsage}
			clients={clients}
			context={
				stats && contextWindow && contextWindow > 0
					? { used: stats.contextTokens, limit: contextWindow }
					: // The owner gets the bar once the model's context window is known: its space stays meanwhile.
						owner
						? "pending"
						: undefined
			}
			onCost={() => openLayer({ kind: "sheet", name: "cost" })}
			onClients={owner ? () => openLayer({ kind: "sheet", name: "share" }) : undefined}
			controls={modelControl}
		/>
	);
	const toBottom = !follow.atBottom && (
		<button type="button" className="to-bottom" onClick={follow.toBottom} aria-label="Scroll to bottom">
			<DownIcon />
		</button>
	);
	// The dock (`Dock`): a one-shot agent's bar above (it has no composer), then the composer, or a bar in its place for
	// those who may not write.
	const subagentBar = oneShot && (
		<div className="composer-wrap subagent-wrap">
			{toBottom}
			<div className="subagent-bar">
				<span>One-shot agent of a script · read-only</span>
				{canWrite && busy && (
					<button type="button" className="round stop" aria-label="Stop" onClick={stop}>
						<StopIcon />
					</button>
				)}
			</div>
		</div>
	);
	// A subagent's actions, in its sheet behind the top bar's dots.
	const agentActions = canWrite && child && !oneShot && subagentControl ? { child, subagentControl } : undefined;
	const readOnlyBar = (!canWrite || failure) && (
		<div className="subagent-bar">
			<span>{failure ? "Session unavailable" : grant ? `Joined as ${grant.name} · read-only` : "Connecting…"}</span>
		</div>
	);
	const queuedRows = queued.length + pendingQueued.length > 0 && (
		<div className="queued">
			{pendingQueued.map((message) => (
				<div key={`outgoing-${message.id}`}>
					<button
						type="button"
						className="queue-edit"
						title="Move back to editor"
						onClick={() => {
							const taken = outbox.take(message.id);
							if (!taken) return;
							restore([taken.text], true);
							restoreFiles(taken.files, true);
							taken.release?.();
						}}
					>
						<span>{message.whenBusy === "steer" ? "Steer" : "Queued"}</span> {plainReferences(message.text)}
					</button>
					<button
						type="button"
						className="queue-remove"
						aria-label="Remove from queue"
						onClick={() => outbox.remove(message.id)}
					>
						<CloseIcon />
					</button>
				</div>
			))}
			{queued.map((item) => (
				<div key={item.id}>
					<button
						type="button"
						className="queue-edit"
						title="Move back to editor"
						onClick={() =>
							writer &&
							dequeue(item.id, async () => {
								const { text } = await writer.dequeue(
									{ submissionId: item.id, restore: true },
									BACKGROUND_CONTEXT,
								);
								if (text) restore([text], true);
							})
						}
					>
						<span>{item.mode === "steer" ? "Steer" : "Queued"}</span> {plainReferences(item.text)}
					</button>
					<button
						type="button"
						className="queue-remove"
						aria-label="Remove from queue"
						onClick={() =>
							writer && dequeue(item.id, () => writer.dequeue({ submissionId: item.id }, BACKGROUND_CONTEXT))
						}
					>
						<CloseIcon />
					</button>
				</div>
			))}
		</div>
	);
	const place = useChatScreen(
		{
			screen: conversationKey({ session: sessionId, conversation: conversationId }),
			above:
				subagentBar ||
				(runningAgents.length > 0 && <RunningAgents agents={runningAgents} onOpen={openConversation} />),
			// A one-shot agent's view has no composer: its bar above has the Stop.
			...(oneShot && canWrite
				? {}
				: {
						composer: readOnlyBar
							? // As in Nycode Mobile, the read-only bar has no scroll-down button.
								{ kind: "bar", bar: readOnlyBar }
							: {
									kind: "composer",
									toBottom,
									queued: queuedRows,
									props: {
										busy,
										disabled: copyTarget,
										...sends,
										onStop: stop,
										attaching,
										completion: fileCompletion,
										...(replying
											? { replying: { name: replying.name, onCancel: () => setReplyTo(undefined) } }
											: {}),
										children: <SlotList prefix="composer" />,
									},
									footer,
								},
					}),
		},
		follow.dock,
	);
	return (
		<>
			<TopBar
				session={session}
				child={child}
				owner={owner}
				moving={moving}
				{...(agentActions ? { onAgentOptions: () => openLayer({ kind: "sheet", name: "subagent" }) } : {})}
			/>
			{agentSheet && agentActions && (
				<Sheet title="Subagent" onClose={closeLayers}>
					<div className="list">
						<button
							type="button"
							className={`row-button ${archived ? "" : "danger"}`}
							onClick={() => {
								closeLayers();
								archive(!archived, () =>
									agentActions.subagentControl.archive(
										{ conversation: agentActions.child.conversationId, archived: !archived },
										BACKGROUND_CONTEXT,
									),
								);
							}}
						>
							<span>{archived ? "Restore" : "Archive"}</span>
						</button>
					</div>
				</Sheet>
			)}
			{cwdSheet && owner && session && (
				<DirectoryPicker
					value={session.cwd}
					env={session.env ?? null}
					moving={{ env: session.env ?? null }}
					sessions={listed}
					onClose={closeLayers}
					onChange={(env, cwd) => {
						const catalog = liveWith(sessions, ...SESSIONS_OWNER);
						if (catalog) relocate(true, () => catalog.relocate({ id: sessionId, env, cwd }, BACKGROUND_CONTEXT));
						closeLayers();
					}}
				/>
			)}
			{costSheet && (
				<CostPanel
					load={async () => {
						const costs = host.hold(
							ChatCosts,
							{ session: sessionId, conversation: conversationId },
							BACKGROUND_CONTEXT,
						);
						try {
							return await costs.costs(BACKGROUND_CONTEXT);
						} finally {
							costs.release();
						}
					}}
					onClose={closeLayers}
				/>
			)}

			<ErrorToast />
			{place(
				<div className="scroller transcript" ref={follow.scroller}>
					{failure && connected ? (
						<div className="hero worker-start-error">
							<h2>Session unavailable</h2>
							<p className="error" role="alert">
								{failure}
							</p>
							{owner ? (
								<div className="actions">
									<button type="button" className="button" disabled={retrying} onClick={() => void retry()}>
										{retrying ? "Retrying…" : "Retry"}
									</button>
									<button
										type="button"
										className="button"
										onClick={() =>
											openLayer({ kind: "sheet", name: "logs", locator: `session:${sessionId}` })
										}
									>
										Show logs
									</button>
								</div>
							) : (
								<p className="muted">Ask the owner to retry this session.</p>
							)}
						</div>
					) : shown ? (
						shown.items.length && rows ? (
							<SessionId.Provider value={sessionId}>
								<WorkingDirectory.Provider value={viewCwd}>
									<ToolActivityContext.Provider value={tools}>
										<OpenConversation.Provider value={openConversation}>
											<OneShotAgents.Provider value={oneShots}>
												<OpenWorkspaceFile.Provider value={canWrite ? openWorkspaceFile : undefined}>
													<OpenTerminal.Provider value={owner ? openTerminal : undefined}>
														<ReplyTo.Provider value={participant && canReply ? startReply : undefined}>
															<BranchFrom.Provider value={branching}>
																<RevealEntry.Provider value={reveal}>
																	<FillGap.Provider value={fillGap}>
																		<Messages
																			transcript={shown}
																			rows={rows}
																			list={follow.list}
																			range={follow.range}
																			stopped={
																				stopped?.sessionId === sessionId &&
																				stopped?.conversationId === conversationId &&
																				!view?.entries.some((entry) =>
																					entry.model?.some(
																						(message) =>
																							message.role === "assistant" &&
																							message.stopReason === "aborted",
																					),
																				)
																			}
																			{...(earlier !== undefined ? { earlier } : {})}
																			onEarlier={() => void loadEarlier()}
																		/>
																	</FillGap.Provider>
																</RevealEntry.Provider>
															</BranchFrom.Provider>
														</ReplyTo.Provider>
													</OpenTerminal.Provider>
												</OpenWorkspaceFile.Provider>
											</OneShotAgents.Provider>
										</OpenConversation.Provider>
									</ToolActivityContext.Provider>
								</WorkingDirectory.Provider>
							</SessionId.Provider>
						) : (
							<div className="hero small-hero">
								<p className="muted">Send a message to start.</p>
							</div>
						)
					) : (
						<div className="hero">
							<div className="spinner large" />
						</div>
					)}
				</div>,
			)}
		</>
	);
}

export { SessionChat };
