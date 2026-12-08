// The new-session screen: the hero with the project and folder picks, the composer whose first message creates the
// session (session-start.ts), and the model controls of the session about to start.

import { BACKGROUND_CONTEXT, isChordError, liveWith, UI_LINGER } from "@p2/app/v1";
import {
	ChevronIcon,
	type CommandTarget,
	ContextUsage,
	closeLayers,
	conversationKey,
	ErrorToast,
	errorText,
	FolderIcon,
	ListIcon,
	lightTap,
	locationLabel,
	Messages,
	NEW_SESSION,
	NycodeLogo,
	navigate,
	openCommandPage,
	openLayer,
	referencedFiles,
	rowEstimates,
	ToolActivities,
	transcriptRows,
	useChatScroll,
	useCommandRouteTarget,
	useComposerState,
	useConnected,
	useHost,
	useNewSessionState,
	useOwner,
	useReadable,
	useRegistry,
	useSheet,
} from "@p2/app/v1/web";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { DirectoryPicker, directoryPickerLayer } from "../../envs/contract.web.tsx";
import { SESSIONS_OWNER } from "../../sessions/contract.ts";
import { Chat } from "../contract.ts";
import { newSessionChoice } from "../models/model-choice.ts";
import { useModelScreen } from "../models/model-screens.ts";
import { sessionStart } from "../session-start.ts";
import { attachingOf } from "./composer.tsx";
import { useChatScreen } from "./frame.tsx";
import { useModelResources, usePageObjects } from "./hooks.ts";
import { holdOutgoingPreviews, joinDraft, OWNER_AUTHOR, outgoingItem, outgoingTranscript, refused } from "./outbox.ts";
import { ModelControls, TopBar } from "./topbar.tsx";

/** The new-session screen as the command menu's target: a model change there applies to the session about to start. */
const NEW_SESSION_TARGET: CommandTarget = { type: "new-session", id: "new", kind: "New session", label: "" };

export function NewSession() {
	const connected = useConnected();
	const host = useHost();
	const owner = useOwner();
	const catalog = usePageObjects().sessions;
	const listed = useReadable(liveWith(catalog, "sessions")?.sessions);
	// Only the owner creates sessions.
	const sessions = liveWith(catalog, ...SESSIONS_OWNER);
	const [resources, setDefault] = useModelResources(useComposerState().fail);
	const recent = useMemo(() => (listed ?? []).toSorted((a, b) => b.updatedAt - a.updatedAt), [listed]);
	const {
		location: selectedLocation,
		setLocation,
		join,
		setJoin,
		choice: selectedChoice,
		setChoice,
	} = useNewSessionState();
	// Unless chosen, the session starts where the latest session that is not archived works: the first of the recent
	// folders the folder button lists.
	const latest = recent.find((session) => session.archivedAt === null);
	const location =
		selectedLocation ?? (latest ? { env: latest.env ?? null, cwd: latest.cwd } : { env: null, cwd: "~" });
	const choice = newSessionChoice(selectedChoice, resources, recent[0]);
	useCommandRouteTarget(NEW_SESSION_TARGET);
	useModelScreen(owner ? NEW_SESSION_TARGET : undefined, choice, {
		choose: setChoice,
		makeDefault: () => {
			if (choice) setDefault(choice);
		},
	});
	const contextWindow = resources?.models.find(
		(entry) => entry.provider === choice?.model.provider && entry.modelId === choice?.model.modelId,
	)?.contextWindow;
	const composer = useComposerState();
	const { draft, setDraft, files, setFiles, restoreFiles, setError, setStopped } = composer;
	const cwdSheet = useSheet("cwd");
	const attaching = attachingOf(composer);
	// The first messages, shown at once while the session is created (session-start.ts).
	const start = useSyncExternalStore(sessionStart.subscribe, sessionStart.snapshot);
	const outgoing = useMemo(() => (start ? outgoingTranscript(start.messages) : undefined), [start]);
	const tools = useRegistry(ToolActivities);
	const rows = useMemo(() => (outgoing ? transcriptRows(outgoing.items, tools) : undefined), [outgoing, tools]);
	const follow = useChatScroll({ ...(rows ? { rows } : {}), estimates: rowEstimates });
	/**
	 * Sends the composer's message without waiting for the session or the connection: it leaves the composer and shows
	 * at once; the session is created when the page is connected, and its outbox delivers the message (session-start.ts).
	 */
	const send = () => {
		const text = draft.trim();
		if (!text || !owner) return;
		if (!choice) {
			openCommandPage("models", NEW_SESSION_TARGET);
			return;
		}
		lightTap();
		setStopped(undefined);
		const id = crypto.randomUUID();
		const picked = referencedFiles(text, files);
		const release = holdOutgoingPreviews(picked);
		sessionStart.add(
			{
				id,
				text,
				files: picked,
				whenBusy: "steer",
				item: outgoingItem(id, text, OWNER_AUTHOR, picked),
				...(release ? { release } : {}),
			},
			// The page chooses the session's ID: a retried creation answers the same session.
			{ session: crypto.randomUUID(), location, choice, ...(join ? { join } : {}) },
		);
		setDraft("");
		setFiles([]);
	};
	// The session is created while the owner's catalog is live; the session opens once it exists, if this screen still
	// shows (the outbox delivers the messages whenever the session is opened).
	const shownHere = useRef(true);
	useEffect(() => {
		shownHere.current = true;
		return () => {
			shownHere.current = false;
		};
	}, []);
	useEffect(() => {
		if (!connected || !sessions) {
			sessionStart.connect(undefined);
			return;
		}
		sessionStart.connect({
			create: async ({ session, location, choice, join }) => {
				// The new session's worker starts beside the creation, not after it (its start waits for the row): held
				// here and lingering for the session's view, which holds it next.
				const chat = host.hold(Chat, { session, conversation: 1 }, BACKGROUND_CONTEXT);
				try {
					await sessions.create(
						{
							id: session,
							env: location.env,
							cwd: location.cwd,
							model: choice.model,
							thinkingLevel: choice.thinkingLevel,
						},
						BACKGROUND_CONTEXT,
					);
					UI_LINGER.release(chat, Chat.name);
				} catch (error) {
					chat.release();
					throw error;
				}
				// A project's "+": the session joins the project once it exists, so a refused creation leaves no membership
				// behind; a failed join leaves the session as it is, and the toast says why.
				if (join) void join.run(session).catch(composer.fail);
			},
			// The server's own errors (a missing directory, an unknown model) refuse; a lost connection is tried again.
			refused: (error) => !isChordError(error) || refused(error),
			created: (session) => {
				// The next new session starts in no project unless its "+" is used again.
				setJoin(undefined);
				if (shownHere.current) navigate({ session }, { replace: true });
			},
			restore: (messages, error) => {
				setDraft((current) => joinDraft(...messages.map((message) => message.text), current));
				restoreFiles(messages.flatMap((message) => message.files));
				setError(errorText(error));
			},
		});
		return () => sessionStart.connect(undefined);
	}, [connected, sessions, host, setDraft, restoreFiles, setError, setJoin, composer.fail]);
	// Leaving the page loses a session not created yet: the browser asks first.
	useEffect(() => {
		if (!start) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [start]);
	const place = useChatScreen(
		{
			screen: conversationKey(NEW_SESSION),
			composer: owner
				? {
						kind: "composer",
						props: { busy: false, disabled: false, send: { label: "Send", run: send }, attaching },
						footer: (
							<div className="session-usage">
								<div className="session-controls">
									<ModelControls
										resources={resources}
										choice={choice}
										target={NEW_SESSION_TARGET}
										onDefault={setDefault}
									/>
								</div>
								{/* The session's context bar, empty: the dock keeps its height when Send opens the session. */}
								<ContextUsage {...(contextWindow ? { used: 0, limit: contextWindow } : {})} />
							</div>
						),
					}
				: {
						kind: "bar",
						bar: (
							<div className="subagent-bar">
								<span>Connecting…</span>
							</div>
						),
					},
		},
		follow.dock,
	);
	return (
		<>
			<TopBar />
			{cwdSheet && (
				<DirectoryPicker
					value={location.cwd}
					env={location.env}
					sessions={listed}
					onChange={(env, cwd) => {
						setLocation({ env, cwd });
						closeLayers();
					}}
					onClose={closeLayers}
				/>
			)}
			<ErrorToast />
			{place(
				<div className={outgoing ? "scroller transcript" : "scroller"} ref={follow.scroller}>
					{outgoing && rows ? (
						<Messages transcript={outgoing} rows={rows} list={follow.list} range={follow.range} />
					) : (
						<div className="hero">
							<div className="hero-title">
								<NycodeLogo />
								<h2>What should Nycode do?</h2>
							</div>
							{/* The project the session joins, then where it starts: each opens its own picker. */}
							<div className="new-session-choices">
								{owner && (
									<button
										type="button"
										className="project-pick"
										aria-label={`Project: ${join?.label ?? "No project"}`}
										onClick={() => openCommandPage("new-session-project", NEW_SESSION_TARGET)}
									>
										<ListIcon />
										<span>{join?.label ?? "No project"}</span>
										<ChevronIcon size={14} />
									</button>
								)}
								<button
									type="button"
									className="cwd-pick"
									onClick={() => openLayer(directoryPickerLayer(location.env, location.cwd))}
								>
									<FolderIcon />
									<span>{locationLabel(location.env, location.cwd)}</span>
									<ChevronIcon size={14} />
								</button>
							</div>
							{owner && resources && !resources.credentials.length && (
								<button
									type="button"
									className="button"
									onClick={() => openLayer({ kind: "sheet", name: "providers" })}
								>
									Sign in to a provider
								</button>
							)}
						</div>
					)}
				</div>,
			)}
		</>
	);
}
