import type { Location, Ref } from "@p2/app/v1";
import { BACKGROUND_CONTEXT, filePreview, follow } from "@p2/app/v1";
import {
	CloseIcon,
	CommentIcon,
	DiffIcon,
	FolderIcon,
	type Navigation,
	RefreshIcon,
	routeKey,
	SearchIcon,
	Slot,
	TerminalIcon,
	useDragSize,
	usePointerKind,
	useScrollMemory,
	type WorkspaceFileRoute,
	type WorkspaceRoute,
	type WorkspaceTab,
} from "@p2/app/v1/web";
import {
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	useCallback,
	useDeferredValue,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { Workspace } from "../contract.ts";
import type { WorkspaceCommit, WorkspaceQuery, WorkspaceResult } from "../env/protocol.ts";
import { type FileView, WorkspaceFile } from "./file.tsx";
import { rankFiles } from "./fuzzy.ts";
import { ChangesTab } from "./panel/changes-tab.tsx";
import { CommentsTab } from "./panel/comments-tab.tsx";
import { FilesTab } from "./panel/files-tab.tsx";
import { useReviewComments } from "./panel/review.ts";
import { SearchTab } from "./panel/search-tab.tsx";
import {
	expandedFolders,
	FILTER_RESULTS,
	invalidate,
	LOG_PAGE,
	type Loaded,
	results,
	SPLIT_MIN,
} from "./panel/util.tsx";
import { showWorkspaceTab } from "./tabs.ts";

// Right-hand panel for the viewed conversation's working directory. All data comes
// from that conversation's execution environment via the worker; media and downloads
// use the separately authorized /workspace-file endpoint. Where it is (tab, folder,
// file, commit, search) is part of the route: folders, files and commits are steps.
export function WorkspacePanel({
	workspace,
	nav,
	route,
	sessionId,
	conversationId,
	attached,
	unavailable,
	onRetry,
	cwd,
	where,
	label,
	owner,
	onSend,
}: {
	workspace: Ref<typeof Workspace> | undefined;
	nav: Navigation;
	route: WorkspaceRoute;
	sessionId: string;
	conversationId: number;
	/** The conversation's snapshot arrived: the server answers workspace queries only for the viewed conversation. */
	attached: boolean;
	/** Why the workspace could not be opened, while it is not attached; with `onRetry` to open it again. */
	unavailable?: string;
	onRetry?: () => void;
	cwd: string;
	/** Where the conversation works, as people read it (`gpu:/path`). */
	where?: string;
	/** A location as people read it: the header shows where the workspace is really open once it answered. */
	label?: (location: Location) => string;
	/** Terminals are a shell on the session's machine: only the owner gets them. */
	owner: boolean;
	/** Deliver review comments as the user's next message; absent for viewers who cannot send. */
	onSend?: (text: string) => Promise<void>;
}) {
	const pointer = usePointerKind();
	const { tab, directory, file: selection, commit: openCommit, search: submitted } = route;
	// Docked with room for a file beside the list (measured below): Files, Changes and Search then show the open file
	// to the left of their list instead of in its place. Phones and narrow windows keep one column.
	const [roomy, setRoomy] = useState(false);
	const split = roomy && selection !== undefined && (tab === "files" || tab === "changes" || tab === "search");
	// Changes applied to the latest route, not this render's: queued steps may be pending.
	const update = (change: (current: WorkspaceRoute) => WorkspaceRoute) => (current: typeof nav.route) => ({
		...current,
		...(current.workspace ? { workspace: change(current.workspace) } : {}),
	});
	const step = (next: Partial<WorkspaceRoute>) =>
		void nav.push(update((current) => ({ ...current, ...next }))(nav.route));
	// Folders expand in place (not a step). The last expanded folder is where uploads go; collapsing it or a folder
	// around it moves that to the collapsed folder's parent.
	const toggleFolder = (path: string) => {
		const open = !expanded.has(path);
		const next = new Set(expanded);
		if (open) {
			next.add(path);
			prefetch(`list:${path}`, { kind: "list", path });
		} else next.delete(path);
		setExpanded(next);
		const current = nav.route.workspace?.directory ?? "";
		const target = open
			? path
			: current === path || current.startsWith(`${path}/`)
				? path.slice(0, Math.max(0, path.lastIndexOf("/")))
				: current;
		if (target !== current) void nav.replace(update((workspace) => ({ ...workspace, directory: target }))(nav.route));
	};
	// Opening a file is a step; leaving it goes up to the list it was opened from.
	const setSelection = (next: WorkspaceFileRoute | undefined) => {
		if (next && selection && routeKey(next) === routeKey(selection)) return;
		if (next?.view === "changes")
			prefetch(`diff:context-3:${next.commit ?? ""}:${next.path}`, {
				kind: "diff",
				path: next.path,
				context: 3,
				...(next.commit ? { commit: next.commit } : {}),
			});
		else if (next)
			prefetch(`file:${next.commit ?? ""}:${next.path}`, {
				kind: "file",
				path: next.path,
				...(next.commit ? { commit: next.commit } : {}),
			});
		if (next) step({ file: next });
		else void nav.close(update((current) => ({ ...current, file: undefined })));
	};
	const setOpenCommit = (hash: string | undefined) =>
		hash
			? step({ commit: hash, file: undefined })
			: void nav.close(update((current) => ({ ...current, commit: undefined, file: undefined })));
	const setSubmitted = (search: WorkspaceRoute["search"]) =>
		void nav.replace(update((current) => ({ ...current, search }))(nav.route));
	const setTab = (next: WorkspaceTab) => showWorkspaceTab(nav, next);
	const [contextLines, setContextLines] = useState(3);
	// Inputs start from the submitted search a restored entry carries.
	const [searchText, setSearchText] = useState(submitted?.text ?? "");
	const [include, setInclude] = useState(submitted?.include ?? "");
	const [exclude, setExclude] = useState(submitted?.exclude ?? "");
	const [filters, setFilters] = useState(Boolean(submitted?.include || submitted?.exclude));
	const searchKey = `search:${JSON.stringify(submitted)}`;
	const [search, setSearch] = useState<Loaded<Extract<WorkspaceResult, { kind: "search" }>>>({ loading: false });
	const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
	const [wrap, setWrap] = useState(() => localStorage.getItem("nycode-workspace-wrap") === "1");
	const [version, setVersion] = useState(0);
	// The Files tree: every shown folder's listing, by path ("" is the root).
	const [listings, setListings] = useState<Record<string, Loaded<Extract<WorkspaceResult, { kind: "list" }>>>>({});
	const folderKey = `${sessionId}\0${conversationId}`;
	const [expanded, setExpandedState] = useState<ReadonlySet<string>>(new Set());
	// A restored route's folder shows expanded, with the folders around it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only when the conversation changes, see below.
	useEffect(() => {
		const next = new Set(expandedFolders.get(folderKey));
		const segments = directory ? directory.split("/") : [];
		for (let index = 1; index <= segments.length; index++) next.add(segments.slice(0, index).join("/"));
		setExpandedState(next);
		// Only when the conversation changes: later folder changes come from the tree itself.
	}, [folderKey]);
	const setExpanded = (next: ReadonlySet<string>) => {
		setExpandedState(next);
		expandedFolders.set(folderKey, next);
	};
	const [fileFilter, setFileFilter] = useState("");
	const filterText = useDeferredValue(fileFilter.trim() ? fileFilter : "");
	const [fileIndex, setFileIndex] = useState<Loaded<Extract<WorkspaceResult, { kind: "files" }>>>({ loading: false });
	const [status, setStatus] = useState<Loaded<Extract<WorkspaceResult, { kind: "status" }>>>({ loading: true });
	const [place, setPlace] = useState<Loaded<Extract<WorkspaceResult, { kind: "place" }>>>({ loading: true });
	const [file, setFile] = useState<Loaded<Extract<WorkspaceResult, { kind: "file" }>>>({ loading: true });
	const [diff, setDiff] = useState<Loaded<Extract<WorkspaceResult, { kind: "diff" }>>>({ loading: true });
	const { comments, setComments, editor, setEditor, commented, send, sending } = useReviewComments(
		sessionId,
		conversationId,
		onSend,
	);
	// Branch history, paged; a live refresh reloads as many commits as are shown.
	const [log, setLog] = useState<{
		commits: WorkspaceCommit[];
		more: boolean;
		upstream?: string | undefined;
		error?: string | undefined;
	}>({
		commits: [],
		more: false,
	});
	const shown = useRef(LOG_PAGE);
	const [commitDetail, setCommitDetail] = useState<Loaded<Extract<WorkspaceResult, { kind: "commit" }>>>({
		loading: false,
	});
	const [uploading, setUploading] = useState<string>();
	const [uploadError, setUploadError] = useState<string>();
	// Until the conversation is attached, queries wait instead of failing; attaching
	// changes this function, so every load runs again.
	const query = useCallback(
		async <T extends WorkspaceResult>(value: WorkspaceQuery): Promise<T> => {
			if (!workspace || !attached) return new Promise<T>(() => {});
			return (await workspace.query(value, BACKGROUND_CONTEXT)) as T;
		},
		[workspace, attached],
	);

	const fileUrl = (path: string) =>
		`/workspace-file?${new URLSearchParams({ session: sessionId, conversation: String(conversationId), path })}`;

	// biome-ignore lint/correctness/useExhaustiveDependencies: another file starts with the default context.
	useEffect(() => setContextLines(3), [selection?.path]);

	// Native handle lifetime leases the watch; changes invalidate the same mobile cache without a heartbeat request.
	useEffect(() => {
		invalidate(sessionId, conversationId);
		let first = true;
		let pending: ReturnType<typeof setTimeout> | undefined;
		if (!workspace) return;
		const stop = follow(workspace.changes, () => {
			if (first) {
				first = false;
				return;
			}
			invalidate(sessionId, conversationId);
			clearTimeout(pending);
			pending = setTimeout(() => setVersion((current) => current + 1), 500);
		});
		return () => {
			clearTimeout(pending);
			stop?.();
		};
	}, [workspace, sessionId, conversationId]);

	// Answers are kept per conversation (results): Back and revisits show a fresh one without a request and a stale one
	// at once while it refreshes, and a tap's request (prefetch) is joined instead of repeated. Nothing is cached before
	// the conversation is attached, when queries wait without answering.
	const scoped = (key: string) => `${sessionId}\0${conversationId}\0${key}`;
	// biome-ignore lint/correctness/useExhaustiveDependencies: scoped is recreated each render and depends only on sessionId and conversationId.
	const load = useCallback(
		<T,>(key: string, request: () => Promise<T>, set: Dispatch<SetStateAction<Loaded<T>>>) => {
			let current = true;
			const cached = attached ? (results.get(scoped(key)) as T | undefined) : undefined;
			if (cached !== undefined && results.fresh(scoped(key))) {
				set({ key, value: cached, loading: false });
				return;
			}
			// Live refreshes keep showing the previous value instead of flashing a spinner.
			set((previous) =>
				previous.key === key
					? { ...previous, loading: true }
					: cached !== undefined
						? { key, value: cached, loading: true }
						: { key, loading: true },
			);
			(attached ? (results.fetch(scoped(key), request) as Promise<T>) : request()).then(
				(value) => current && set({ key, value, loading: false }),
				(error: Error) => current && set({ key, error: error.message, loading: false }),
			);
			return () => {
				current = false;
			};
		},
		[attached, sessionId, conversationId],
	);
	/** Start loading what a tap opens, together with its navigation step. */
	const prefetch = (key: string, value: WorkspaceQuery) => {
		if (attached && !results.fresh(scoped(key))) results.prefetch(scoped(key), () => query(value));
	};
	// Only what is shown loads: a change under an open file reloads the file, not the folder listing behind it.
	const showsListing = tab === "files" && (!selection || split);
	const showsSearch = tab === "search" && (!selection || split);
	// Folders the tree shows: the root and each expanded folder inside a shown one that lists it.
	const shownFolders: string[] = [""];
	for (let index = 0; index < shownFolders.length; index++) {
		const folder = shownFolders[index] ?? "";
		for (const entry of listings[folder]?.value?.entries ?? []) {
			const path = folder ? `${folder}/${entry.name}` : entry.name;
			if (entry.kind === "directory" && expanded.has(path)) shownFolders.push(path);
		}
	}
	const shownKey = shownFolders.join("\0");
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(() => {
		if (!showsListing || filterText) return;
		const stops = shownKey.split("\0").map((path) =>
			load(
				`list:${path}`,
				() => query<Extract<WorkspaceResult, { kind: "list" }>>({ kind: "list", path }),
				(action) =>
					setListings((current) => ({
						...current,
						[path]: typeof action === "function" ? action(current[path] ?? { loading: true }) : action,
					})),
			),
		);
		return () => {
			for (const stop of stops) stop?.();
		};
	}, [shownKey, load, query, version, showsListing, filterText]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(() => {
		if (!showsListing || !filterText) return;
		return load("files", () => query<Extract<WorkspaceResult, { kind: "files" }>>({ kind: "files" }), setFileIndex);
	}, [load, query, version, showsListing, filterText]);
	const filePaths = fileIndex.value?.paths;
	const ranked = useMemo(
		() => (filePaths && filterText ? rankFiles(filePaths, filterText, FILTER_RESULTS) : []),
		[filePaths, filterText],
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(
		() => load("status", () => query<Extract<WorkspaceResult, { kind: "status" }>>({ kind: "status" }), setStatus),
		[load, query, version],
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(
		() => load("place", () => query<Extract<WorkspaceResult, { kind: "place" }>>({ kind: "place" }), setPlace),
		[load, query, version],
	);
	const opened = place.value?.location;
	const shownWhere = opened && label ? label(opened) : where;
	const moveNote = place.value?.failed
		? `Moving the session to ${label ? label(place.value.failed.to) : place.value.failed.to.cwd} failed: ${place.value.failed.error}`
		: place.value?.pending
			? `The session moves to ${label ? label(place.value.pending) : place.value.pending.cwd} when its turn ends.`
			: undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(() => {
		if (tab !== "changes") return;
		let current = true;
		query<Extract<WorkspaceResult, { kind: "log" }>>({
			kind: "log",
			skip: 0,
			limit: Math.min(shown.current, 500),
		}).then(
			(value) => current && setLog({ commits: value.commits, more: value.more, upstream: value.upstream }),
			(error: Error) => current && setLog((previous) => ({ ...previous, error: error.message })),
		);
		return () => {
			current = false;
		};
	}, [query, tab, version]);
	const loadMore = () => {
		const skip = log.commits.length;
		query<Extract<WorkspaceResult, { kind: "log" }>>({ kind: "log", skip, limit: LOG_PAGE }).then(
			(value) => {
				shown.current = skip + value.commits.length;
				setLog((previous) => ({
					...previous,
					commits: [...previous.commits.slice(0, skip), ...value.commits],
					more: value.more,
				}));
			},
			(error: Error) => setLog((previous) => ({ ...previous, error: error.message })),
		);
	};
	useEffect(() => {
		if (!openCommit) return;
		return load(
			`commit:${openCommit}`,
			() => query<Extract<WorkspaceResult, { kind: "commit" }>>({ kind: "commit", commit: openCommit }),
			setCommitDetail,
		);
	}, [load, query, openCommit]);
	const upload = async (picked: File[]) => {
		setUploadError(undefined);
		for (const entry of picked) {
			setUploading(entry.name);
			const params = new URLSearchParams({
				session: sessionId,
				conversation: String(conversationId),
				path: directory,
				name: entry.name,
			});
			try {
				const response = await fetch(`/workspace-upload?${params}`, {
					method: "POST",
					body: entry,
					credentials: "same-origin",
				});
				const result = (await response.json().catch(() => ({}))) as { error?: string };
				if (!response.ok) throw new Error(result.error ?? `Upload failed (${response.status})`);
			} catch (error) {
				setUploadError(`${entry.name}: ${error instanceof Error ? error.message : "upload failed"}`);
				break;
			}
		}
		setUploading(undefined);
		invalidate(sessionId, conversationId);
		setVersion((current) => current + 1);
	};
	const changes = status.value?.kind === "status" && status.value.repo ? status.value.changes : [];
	const commitChanges =
		commitDetail.key === `commit:${openCommit}` && commitDetail.value ? commitDetail.value.changes : [];
	const selectedChange = selection
		? (selection.commit ? commitChanges : changes).find((entry) => entry.path === selection.path)
		: undefined;
	// File and Preview need the file (unless deleted); Changes and a changed File need a diff.
	const needsFile = selection !== undefined && selection.view !== "changes" && !selectedChange?.status.includes("D");
	const diffMode =
		selection?.view === "changes"
			? `context-${contextLines}`
			: selection?.view === "file" && selectedChange
				? "full"
				: undefined;
	const at = selection?.commit;
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed by the selected path, not the selection object; version triggers refetches.
	useEffect(() => {
		if (!selection || !needsFile) return;
		return load(
			`file:${at ?? ""}:${selection.path}`,
			() =>
				query<Extract<WorkspaceResult, { kind: "file" }>>({
					kind: "file",
					path: selection.path,
					...(at ? { commit: at } : {}),
				}),
			setFile,
		);
	}, [load, query, selection?.path, at, needsFile, version]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed by the selected path, not the selection object; version triggers refetches.
	useEffect(() => {
		if (!selection || !diffMode) return;
		return load(
			`diff:${diffMode}:${at ?? ""}:${selection.path}`,
			() =>
				query<Extract<WorkspaceResult, { kind: "diff" }>>({
					kind: "diff",
					path: selection.path,
					...(diffMode === "full" ? { full: true } : { context: contextLines }),
					...(at ? { commit: at } : {}),
				}),
			setDiff,
		);
	}, [load, query, selection?.path, at, diffMode, contextLines, version]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: version triggers refetches.
	useEffect(() => {
		if (!submitted || !showsSearch) return;
		return load(
			searchKey,
			() =>
				query<Extract<WorkspaceResult, { kind: "search" }>>({
					kind: "search",
					text: submitted.text,
					path: "",
					...(submitted.include ? { include: submitted.include } : {}),
					...(submitted.exclude ? { exclude: submitted.exclude } : {}),
				}),
			setSearch,
		);
	}, [load, query, submitted, searchKey, version, showsSearch]);

	const panel = useRef<HTMLElement>(null);
	// Each list, file and commit keeps its scroll position for Back. Keyed by the panel's
	// location only: a sheet opened beside the docked panel leaves it where it was.
	const scroller = useRef<HTMLDivElement>(null);
	// Beside an open file, the list is the same step as without it.
	// The upload folder changes without a step: it is not part of the location.
	const located = { ...route, directory: "" };
	useScrollMemory(
		scroller,
		routeKey({ sessionId, conversationId, route: split ? { ...located, file: undefined } : located }),
	);
	const previewScroller = useRef<HTMLDivElement>(null);
	useScrollMemory(previewScroller, routeKey({ sessionId, conversationId, route: located, preview: split }));
	// A changed filter starts its results at the top.
	const shownFilter = useRef(filterText);
	useEffect(() => {
		if (shownFilter.current === filterText) return;
		shownFilter.current = filterText;
		scroller.current?.scrollTo({ top: 0 });
	}, [filterText]);
	// Its width, dragged from the left edge and remembered; phones ignore it (full screen).
	const width = useDragSize("nycode-workspace-width", "--workspace-width");
	// Room to split: the chat and the panel share what the sidebar leaves; the list keeps its width, and the chat and
	// the file column split the rest equally (flex in style.css). Their sum doesn't change when the split toggles.
	const column = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const element = panel.current;
		const main = element?.parentElement?.querySelector<HTMLElement>(":scope > .main");
		const list = column.current;
		if (!element || !main || !list) return;
		const docked = window.matchMedia("(min-width: 1280px)");
		const measure = () =>
			setRoomy(docked.matches && main.offsetWidth + element.offsetWidth - list.offsetWidth >= 2 * SPLIT_MIN);
		measure();
		const observer = new ResizeObserver(measure);
		for (const target of [element, main, list]) observer.observe(target);
		docked.addEventListener("change", measure);
		return () => {
			observer.disconnect();
			docked.removeEventListener("change", measure);
		};
	}, []);
	const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
		const element = panel.current;
		if (!element) return;
		const right = element.getBoundingClientRect().right;
		width.drag(event, element, (moved) => Math.min(Math.max(right - moved.clientX, 320), window.innerWidth * 0.7));
	};

	const rootName = cwd.replace(/\/+$/, "").split("/").pop() || "/";

	const terminal = tab === "terminal" && owner && !selection;
	// The open file: in place of the list, or beside it when split.
	let fileBody: ReactNode;
	if (selection) {
		const name = selection.path.slice(selection.path.lastIndexOf("/") + 1);
		const kind = filePreview(name)?.kind;
		const deleted = selectedChange?.status.includes("D") ?? false;
		// A commit's version has no working-tree URL, so no media preview or download.
		const previewable =
			!deleted &&
			(kind === "image" || kind === "audio" || kind === "video" || /\.(md|markdown)$/i.test(name)) &&
			!(at && kind !== undefined && kind !== "text");
		const views: FileView[] = [
			...(selectedChange ? (["changes"] as const) : []),
			...(deleted ? [] : (["file"] as const)),
			...(previewable ? (["preview"] as const) : []),
		];
		const current = (key: string, loaded: Loaded<unknown>) => (loaded.key === key ? loaded : undefined);
		const fileLoaded = current(`file:${at ?? ""}:${selection.path}`, file) as typeof file | undefined;
		const diffLoaded = diffMode
			? (current(`diff:${diffMode}:${at ?? ""}:${selection.path}`, diff) as typeof diff | undefined)
			: undefined;
		fileBody = (
			<WorkspaceFile
				path={selection.path}
				view={selection.view}
				views={views}
				file={needsFile ? fileLoaded?.value : undefined}
				diff={diffMode ? diffLoaded?.value : undefined}
				error={(needsFile ? fileLoaded?.error : undefined) ?? (diffMode ? diffLoaded?.error : undefined)}
				url={at ? undefined : fileUrl(selection.path)}
				commit={at}
				wrap={wrap}
				comments={comments}
				editor={editor}
				onEditor={setEditor}
				line={selection.line}
				contextLines={contextLines}
				onContext={setContextLines}
				onView={(view) =>
					void nav.replace(update((current) => ({ ...current, file: { ...selection, view } }))(nav.route))
				}
				onWrap={() => {
					localStorage.setItem("nycode-workspace-wrap", wrap ? "0" : "1");
					setWrap(!wrap);
				}}
				onBack={() => setSelection(undefined)}
				closable={split}
				onComments={setComments}
				onSendOne={onSend && !sending ? (comment) => send([comment]) : undefined}
			/>
		);
	}
	let body: ReactNode;
	if (!terminal && !attached && unavailable !== undefined) {
		body = (
			<>
				<p className="notice error workspace-note">The workspace could not be opened: {unavailable}</p>
				{onRetry && (
					<button type="button" className="text-action workspace-note" onClick={onRetry}>
						Retry
					</button>
				)}
			</>
		);
	} else if (terminal) {
		body = <Slot name="workspace-terminal" />;
	} else if (selection && !split) {
		body = fileBody;
	} else if (tab === "files") {
		body = (
			<FilesTab
				listings={listings}
				expanded={expanded}
				toggleFolder={toggleFolder}
				selection={selection}
				split={split}
				setSelection={setSelection}
				fileFilter={fileFilter}
				setFileFilter={setFileFilter}
				filterText={filterText}
				ranked={ranked}
				fileIndex={fileIndex}
				filePaths={filePaths}
				upload={upload}
				uploading={uploading}
				uploadError={uploadError}
				directory={directory}
				rootName={rootName}
			/>
		);
	} else if (tab === "comments") {
		body = (
			<CommentsTab
				comments={comments}
				step={step}
				onSend={onSend}
				sending={sending}
				send={send}
				setComments={setComments}
				pointer={pointer}
			/>
		);
	} else if (tab === "search") {
		body = (
			<SearchTab
				search={search}
				searchKey={searchKey}
				submitted={submitted}
				searchText={searchText}
				setSearchText={setSearchText}
				include={include}
				setInclude={setInclude}
				exclude={exclude}
				setExclude={setExclude}
				filters={filters}
				setFilters={setFilters}
				setSubmitted={setSubmitted}
				split={split}
				selection={selection}
				setSelection={setSelection}
			/>
		);
	} else {
		body = (
			<ChangesTab
				status={status}
				log={log}
				openCommit={openCommit}
				commitDetail={commitDetail}
				collapsed={collapsed}
				setCollapsed={setCollapsed}
				selection={selection}
				split={split}
				setSelection={setSelection}
				setOpenCommit={setOpenCommit}
				comments={comments}
				loadMore={loadMore}
			/>
		);
	}

	return (
		<aside className={`workspace ${split ? "split" : ""}`} aria-label="Workspace" ref={panel} style={width.style}>
			{/* The column stays the second child either way, so toggling the split never remounts the list. */}
			{split && (
				<section className="workspace-preview" aria-label="Open file">
					<div className="workspace-preview-body" ref={previewScroller}>
						{fileBody}
					</div>
				</section>
			)}
			<div className="workspace-column" ref={column}>
				<button
					type="button"
					className="workspace-resize"
					aria-label="Drag to resize workspace"
					tabIndex={-1}
					onPointerDown={startResize}
				/>
				<header className="workspace-head">
					<div className="workspace-tabs">
						{(
							[
								["files", "Files", <FolderIcon key="icon" size={20} />, 0],
								["changes", "Changes", <DiffIcon key="icon" />, changes.length],
								["search", "Search", <SearchIcon key="icon" size={20} />, 0],
								["comments", "Comments", <CommentIcon key="icon" />, comments.length],
								...(owner ? [["terminal", "Terminal", <TerminalIcon key="icon" size={20} />, 0] as const] : []),
							] as const
						).map(([id, label, icon, count]) => (
							<button
								key={id}
								type="button"
								aria-pressed={tab === id}
								aria-label={count ? `${label} (${count})` : label}
								title={label}
								onClick={() => setTab(id)}
							>
								{icon}
								{count > 0 && <span>{count}</span>}
							</button>
						))}
					</div>
					<span className="spacer workspace-location" title={shownWhere}>
						{shownWhere}
					</span>
					{!terminal && (
						<button
							type="button"
							className="icon-button"
							onClick={() => {
								invalidate(sessionId, conversationId);
								setVersion((current) => current + 1);
							}}
							aria-label="Refresh"
							title="Refresh"
						>
							<RefreshIcon />
						</button>
					)}
					<button
						type="button"
						className="icon-button"
						onClick={() => void nav.close((current) => ({ ...current, workspace: undefined }))}
						aria-label="Close workspace"
					>
						<CloseIcon />
					</button>
				</header>
				<div className={`workspace-body ${terminal ? "terminal-body" : ""}`} ref={scroller}>
					{moveNote && !terminal && <p className="notice workspace-note">{moveNote}</p>}
					{body}
				</div>
				{comments.length > 0 && (
					<div className="review-bar">
						<span>
							{comments.length} comment{comments.length === 1 ? "" : "s"}
							{commented.size > 1 ? ` in ${commented.size} files` : ""}
						</span>
						<button
							type="button"
							className="text-action"
							onClick={() => {
								setComments([]);
								setEditor(undefined);
							}}
						>
							Discard
						</button>
						<button
							type="button"
							className="button primary"
							disabled={!onSend || sending}
							onClick={() => send(comments)}
						>
							Send all
						</button>
					</div>
				)}
			</div>
		</aside>
	);
}
