// The sidebar's data hook: the catalog's rows as the sidebar and its list pages show them (state, operations,
// subagents, projects, settings), and the owner's actions on them, each optimistic (`useOptimisticCall`).
import { Access, BACKGROUND_CONTEXT, grantMode, kept, keptWith, live, liveWith, type Ref } from "@p2/app/v1";
import {
	NEW_SESSION,
	navigate,
	useComposerState,
	useHost,
	useNavigation,
	useObject,
	useOptimisticCall,
	useOwner,
	useReadable,
	useRoute,
} from "@p2/app/v1/web";
import { useCallback, useMemo } from "react";
import { Envs } from "../../envs/contract.ts";
import { type ArchivedProject, type Project, Projects } from "../../projects/contract.ts";
import { SidebarRollups } from "../../rollups/contract.ts";
import { Search, SessionReads } from "../../search/contract.ts";
import { SessionStatus } from "../../status/contract.ts";
import { type Child, Subagents } from "../../subagents/contract.ts";
import { archiveSubagent, stopRuns } from "../catalog/agent-actions.ts";
import {
	type Operation,
	SESSIONS_OWNER,
	type Session,
	Sessions,
	SidebarSettings,
	type SidebarWindow,
} from "../contract.ts";
import { customRollup } from "../sidebar/custom.ts";
import { ARCHIVE, arranged, ROLLUPS, type RollupContext, type SidebarRow } from "../sidebar/model.ts";
import { folderName } from "../sidebar/rows/Row.tsx";
import { useNow } from "../sidebar/Sidebar.tsx";

/** No archived projects (one value, so the page data keeps its identity across renders). */
const NO_ARCHIVED: readonly ArchivedProject[] = [];

/** The projects and the sessions' projects as the sidebar shows them: as known, with the owner's moves in flight. */
type ProjectsShown = {
	readonly projects: readonly Project[] | undefined;
	readonly memberships: Readonly<Record<string, string>> | undefined;
};

/** A move in flight: a session to a project (null: to none), or a project before another one (null: to the end). */
type ProjectGuess =
	| { readonly kind: "assign"; readonly session: string; readonly project: string | null }
	| { readonly kind: "move"; readonly name: string; readonly before: string | null };

/** `shown` with `guess` applied, as the server will have it. */
function applyProjectGuess(shown: ProjectsShown, guess: ProjectGuess): ProjectsShown {
	if (guess.kind === "assign") {
		const { [guess.session]: _left, ...others } = shown.memberships ?? {};
		return { ...shown, memberships: guess.project === null ? others : { ...others, [guess.session]: guess.project } };
	}
	const list = shown.projects ?? [];
	const moved = list.find((project) => project.name === guess.name);
	if (!moved || guess.before === guess.name) return shown;
	const rest = list.filter((project) => project !== moved);
	const at = guess.before === null ? -1 : rest.findIndex((project) => project.name === guess.before);
	return { ...shown, projects: at === -1 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)] };
}

/** A session without subagents (one value, so its rows keep their identity across renders). */
const NO_SUBAGENTS: readonly Child[] = [];

/** What a row says about a lifecycle operation (`Sessions.operations`), by kind: running, and failed. */
const OPERATION_LABELS: Record<Operation["kind"], { running: string; failed: string }> = {
	relocate: { running: "Moving…", failed: "Move failed" },
	clone: { running: "Cloning…", failed: "Clone failed" },
	fork: { running: "Forking…", failed: "Fork failed" },
	archive: { running: "Archiving…", failed: "Archive failed" },
};

/**
 * The operation row `session` shows: a failed one of it first (with Dismiss), else one running on it, else a copy
 * into it whose files are still being copied (its worker waits for them).
 */
function operationOf(
	operations: readonly Operation[],
	session: string,
	dismiss: (operation: string) => void,
): SidebarRow["operation"] {
	const failed = operations.find((operation) => operation.phase === "failed" && operation.session === session);
	if (failed?.phase === "failed")
		return { label: OPERATION_LABELS[failed.kind].failed, error: failed.error, dismiss: () => dismiss(failed.id) };
	const running = operations.find((operation) => operation.session === session);
	if (running) return { label: OPERATION_LABELS[running.kind].running };
	const copying = operations.find(
		(operation) => operation.phase === "running" && operation.target === session && operation.copying,
	);
	return copying ? { label: "Copying files…" } : undefined;
}

/** A change to one session's row while its call is in flight. */
type RowGuess = { readonly id: string; readonly change: Partial<Session> };
const applyRow = (rows: Session[] | undefined, { id, change }: RowGuess): Session[] | undefined =>
	rows?.map((row) => (row.id === id ? { ...row, ...change } : row));

/** A subagent archived while its call is in flight. */
type ChildGuess = { readonly session: string; readonly conversation: number };
type Children = Readonly<Record<string, readonly Child[]>>;
const applyArchived = (children: Children | undefined, { session, conversation }: ChildGuess): Children | undefined =>
	children && {
		...children,
		[session]: (children[session] ?? []).map((child) =>
			child.conversationId === conversation ? { ...child, archived: true } : child,
		),
	};

/** The owner's sidebar settings (`SidebarSettings`): the rollups' order and windows, collapsed rollups and groups. */
type Settings = {
	readonly order: readonly string[];
	readonly windows: Readonly<Record<string, SidebarWindow>>;
	readonly collapsed: Readonly<Record<string, boolean>>;
};
const applySettings = (state: Settings, change: Partial<Settings>): Settings => ({ ...state, ...change });
const NO_SETTINGS: Settings = { order: [], windows: {}, collapsed: {} };

/**
 * The sessions as the sidebar and its list pages show them, and what they act with: the catalog's rows (with a row's
 * edit shown at once), their state (working, unread, failed, an operation), what the rollups collect from (projects),
 * the owner's settings, opening and restoring a session, and its items' actions (stopping runs, archiving a session or
 * a subagent). Reads use `keptIn`: while the connection is down the rows stay as last seen; actions need the live
 * objects.
 */
export function useSidebarData() {
	const route = useRoute();
	const host = useHost();
	const nav = useNavigation();
	const service = useObject(Sessions, {});
	const catalog = liveWith(service, ...SESSIONS_OWNER);
	// As the server last said (kept across starts): unread marks and search hold without waiting for Access.
	const owner = useOwner();
	const status = keptWith(useObject(SessionStatus, {}), "statuses");
	const agents = keptWith(useObject(Subagents, {}), "children");
	const { fail, focusWhenOpen } = useComposerState();
	const [list, edit] = useOptimisticCall(useReadable(keptWith(service, "sessions")?.sessions), applyRow, fail);
	const statuses = useReadable(status?.statuses);
	// A subagent's Archive hides it at once; the worker's report follows (or the call fails and it shows again).
	const [children, archiving] = useOptimisticCall(useReadable(agents?.children), applyArchived, fail);
	// Unread answers are the owner's (any device); guests see none and mark nothing.
	const marks = useObject(SessionReads, owner ? {} : undefined);
	const answers = useReadable(marks?.answers);
	const reads = useReadable(marks?.reads);
	// Dismissing a failed operation removes its line at once.
	const [operations, dismissing] = useOptimisticCall(
		useReadable(keptWith(service, ...SESSIONS_OWNER)?.operations) ?? [],
		(list, operation: string) => list.filter((each) => each.id !== operation),
		fail,
	);
	const dismiss = useCallback(
		(operation: string) => {
			if (catalog) dismissing(operation, () => catalog.dismissOperation({ operation }, BACKGROUND_CONTEXT));
		},
		[catalog, dismissing],
	);
	const rows = useMemo(
		() =>
			(list ?? []).map((session): SidebarRow => {
				const busy = statuses?.[session.id]?.busy ?? [];
				return {
					...session,
					env: session.env ?? null,
					worker: {
						busy,
						work: statuses?.[session.id]?.work ?? {},
						error: statuses?.[session.id]?.error,
						failure: statuses?.[session.id]?.failure,
						unread: (answers?.[session.id] ?? 0) > (reads?.[session.id] ?? 0),
					},
					subagents: children?.[session.id] ?? NO_SUBAGENTS,
					operation: operationOf(operations, session.id, dismiss),
				};
			}),
		[list, statuses, children, answers, reads, operations, dismiss],
	);
	// The projects rollup reads the projects and the sessions' projects (`Projects`, from the projects plugin); moving a
	// session or a project shows at once.
	const projectsHeld = useObject(Projects, owner ? {} : undefined);
	const projectsKept = kept(projectsHeld);
	const knownProjects = useReadable(projectsKept?.projects);
	const knownMemberships = useReadable(projectsKept?.sessions);
	const archivedProjects = useReadable(projectsKept?.archived) ?? NO_ARCHIVED;
	const [shownProjects, guessProjects] = useOptimisticCall<ProjectsShown, ProjectGuess>(
		useMemo(() => ({ projects: knownProjects, memberships: knownMemberships }), [knownProjects, knownMemberships]),
		applyProjectGuess,
		fail,
	);
	const { projects, memberships } = shownProjects;
	/** Shows `guess` at once and calls `call` with the live projects; offline the call fails, rolling it back. */
	const changeProjects = useCallback(
		(guess: ProjectGuess, call: (live: Ref<typeof Projects>) => Promise<unknown>) =>
			guessProjects(guess, async () => {
				const live = liveWith(projectsHeld);
				if (!live) throw new Error("Not connected");
				await call(live);
			}),
		[guessProjects, projectsHeld],
	);
	const onAssign = useCallback(
		(session: string, project: string | null) =>
			changeProjects({ kind: "assign", session, project }, (live) =>
				live.assign({ session, project }, BACKGROUND_CONTEXT),
			),
		[changeProjects],
	);
	const onMoveProject = useCallback(
		(name: string, before: string | null) =>
			changeProjects({ kind: "move", name, before }, (live) => live.move({ name, before }, BACKGROUND_CONTEXT)),
		[changeProjects],
	);
	// Folders on a sandbox environment show a lock; only the owner reads environments.
	const envs = useReadable(useObject(Envs, owner ? {} : undefined)?.envs);
	const context = useMemo(
		(): RollupContext => ({
			projects: projects ?? [],
			memberships: memberships ?? {},
			folderName,
			sandboxes: new Set((envs ?? []).flatMap((env) => (env.config.type === "gondolin" ? [env.name] : []))),
		}),
		[projects, memberships, envs],
	);
	const settingsHeld = useObject(SidebarSettings, owner ? {} : undefined);
	const settingsKept = kept(settingsHeld);
	const order = useReadable(settingsKept?.order);
	const windows = useReadable(settingsKept?.windows);
	const collapsed = useReadable(settingsKept?.collapsed);
	const [settings, guessSettings] = useOptimisticCall<Settings, Partial<Settings>>(
		useMemo(
			() => (order ? { order, windows: windows ?? {}, collapsed: collapsed ?? {} } : NO_SETTINGS),
			[order, windows, collapsed],
		),
		applySettings,
		fail,
	);
	/** Shows `change` at once and calls `call` with the live settings; offline the call fails, rolling it back. */
	const changeSettings = useCallback(
		(change: Partial<Settings>, call: (live: Ref<typeof SidebarSettings>) => Promise<unknown>) =>
			guessSettings(change, async () => {
				const live = liveWith(settingsHeld);
				if (!live) throw new Error("Not connected");
				await call(live);
			}),
		[guessSettings, settingsHeld],
	);
	// Rollups made from code (plugins/rollups), before the Archive until the owner moves them.
	const rollupsHeld = useObject(SidebarRollups, owner ? {} : undefined);
	const entries = useReadable(keptWith(rollupsHeld, "rollups")?.rollups);
	const rollups = useMemo(() => {
		const custom = (entries ?? []).map(customRollup);
		const archive = ROLLUPS.filter((rollup) => rollup.key === ARCHIVE);
		return arranged([...ROLLUPS.filter((rollup) => rollup.key !== ARCHIVE), ...custom, ...archive], settings.order);
	}, [entries, settings.order]);
	const now = useNow();
	const view = useMemo(
		() => ({ windows: settings.windows, collapsed: settings.collapsed, now, open: route.session }),
		[settings, now, route.session],
	);
	// A session opens at its main conversation; `/s/<id>` would open conversation 1, which redirects there.
	const targetOf = useCallback(
		(session: string, conversation?: number) => ({
			session,
			conversation: conversation ?? list?.find((each) => each.id === session)?.main ?? 1,
		}),
		[list],
	);
	// The opened composer takes the focus, unless a touch opened it: that would open the keyboard, which a tap on the
	// composer does.
	const onOpen = useCallback(
		(session: string, conversation?: number) => {
			const target = targetOf(session, conversation);
			focusWhenOpen(target);
			navigate(target);
		},
		[targetOf, focusWhenOpen],
	);
	// The restored row is back at once; the session opens once the server has it (an archived one would bounce).
	const onRestore = useCallback(
		(id: string, conversation?: number) => {
			if (!catalog) return;
			const target = targetOf(id, conversation);
			const cancel = focusWhenOpen(target);
			edit({ id, change: { archivedAt: null } }, async () => {
				try {
					await catalog.restore({ id }, BACKGROUND_CONTEXT);
				} catch (error) {
					cancel();
					throw error;
				}
				navigate(target);
			});
		},
		[catalog, edit, targetOf, focusWhenOpen],
	);
	// Who may act on a session's agents: the owner, and a guest with read/write access to it.
	const access = useObject(Access, {});
	const guest = useReadable(keptWith(access, "grant")?.grant);
	const writable = useCallback((session: string) => owner || grantMode(guest, session) === "full", [owner, guest]);
	// An item's Cancel: its runs stop; the inputs they had queued wait as drafts in their conversations.
	const onCancel = useCallback(
		(session: string, conversations: readonly number[]) => void stopRuns(host, session, conversations).catch(fail),
		[host, fail],
	);
	// A session's Archive (the owner's): gone at once, as the Session sheet's Archive; the open one leaves the page.
	const onArchive = useCallback(
		(id: string) =>
			edit({ id, change: { archivedAt: Date.now() } }, async () => {
				if (!catalog) throw new Error("Not connected");
				if (route.session === id) void nav.replace(NEW_SESSION);
				await catalog.archive({ id }, BACKGROUND_CONTEXT);
			}),
		[catalog, route.session, nav, edit],
	);
	const onArchiveAgent = useCallback(
		(session: string, conversation: number) =>
			archiving({ session, conversation }, () => archiveSubagent(host, session, conversation)),
		[archiving, host],
	);
	const searchHeld = useObject(Search, owner ? {} : undefined);
	const search = live(searchHeld);
	// The owner's lists keep their search field while offline; a search waits for the connection (the page skips it).
	const onSearch = useMemo(
		() =>
			searchHeld &&
			((query: string, archived: boolean, sessions: readonly string[]) => {
				const live = liveWith(searchHeld);
				if (!live) return Promise.reject(new Error("Not connected"));
				return live.search({ query, archived, sessions: [...sessions] }, BACKGROUND_CONTEXT);
			}),
		[searchHeld],
	);
	return {
		route,
		catalog,
		owner,
		fail,
		list,
		edit,
		rows,
		answers,
		reads,
		marks,
		search,
		onSearch,
		projects,
		projectsHeld,
		archivedProjects,
		onAssign,
		onMoveProject,
		context,
		settings,
		changeSettings,
		rollups,
		rollupsHeld,
		entries,
		view,
		onOpen,
		onRestore,
		guest,
		writable,
		onCancel,
		onArchive: owner ? onArchive : undefined,
		onArchiveAgent,
	};
}
