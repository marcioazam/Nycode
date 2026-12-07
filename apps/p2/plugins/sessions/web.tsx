// The sidebar and its list pages (sidebar/: the rollups' rules and their views) with the catalog, status, subagent,
// search, project and settings handles supplying their data, the owner's session actions on the rows, the session
// and rollup sheets, and the sessions' command menu commands (commands.tsx).

import { BACKGROUND_CONTEXT, contribute, defineFacet, kept, live, liveWith, type Ref, whenLive } from "@p2/app/v1";
import {
	CommandPages,
	CommandSearches,
	Commands,
	closeLayers,
	getNavigation,
	type Layer,
	MoreIcon,
	NEW_SESSION,
	openLayer,
	openPage,
	rememberMains,
	SlotList,
	Slots,
	startNewSession,
	toggleSidebar,
	useConnected,
	useHost,
	useNavigation,
	useObject,
	useOptimisticCall,
	useReadable,
	useRoute,
	useSheet,
} from "@p2/app/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DirectoryPicker, directoryPickerLayer } from "../envs/contract.web.tsx";
import { ProjectCoordinators, type ProjectPlace, type Projects } from "../projects/contract.ts";
import { SessionTree } from "../tree/contract.ts";
import { branchOf } from "../tree/model/branch-target.ts";
import { SESSIONS_OWNER, type Session, Sessions, type SidebarWindow } from "./contract.ts";
import { type DrawerRows, DrawerRowsContext } from "./contract.web.tsx";
import { customKey } from "./sidebar/custom.ts";
import { ListPage } from "./sidebar/ListPage.tsx";
import {
	listPageOf,
	movable,
	moved,
	type NewTarget,
	OTHER,
	PROJECTS,
	sectionsOf,
	type Wanting,
	wantingOf,
} from "./sidebar/model.ts";
import { publishPage, usePageData } from "./sidebar/page-data.ts";
import { type Coordinators, SidebarView } from "./sidebar/Sidebar.tsx";
import {
	NEW_PROJECT,
	NewProjectSheet,
	newProjectLayer,
	PROJECT_FOLDER,
	placeOf,
} from "./sidebar/sheets/NewProjectSheet.tsx";
import { type CodeSource, RollupSheet } from "./sidebar/sheets/RollupSheet.tsx";
import { BRANCH_SHEET, BranchSheet } from "./ui/BranchSheet.tsx";
import { SESSION_COMMANDS, SESSION_PAGES, SESSION_SEARCH } from "./ui/commands.tsx";
import {
	locatingProject,
	PROJECT_COMMANDS,
	PROJECT_LOCATION,
	PROJECT_PAGES,
	projectJoin,
} from "./ui/project-commands.tsx";
import { SessionSheet } from "./ui/SessionSheet.tsx";
import { useSidebarData } from "./ui/sidebar-data.ts";

/** Closes the top layer only (a sheet), keeping those below it (a phone's drawer). */
const closeTopLayer = () => void getNavigation().close((route) => ({ ...route, layers: route.layers.slice(0, -1) }));

const NO_OPENING: ReadonlySet<string> = new Set();
const NO_COORDINATORS: Readonly<Record<string, string>> = {};

const subscribeVisibility = (listener: () => void) => {
	document.addEventListener("visibilitychange", listener);
	return () => document.removeEventListener("visibilitychange", listener);
};
/** Whether the page is shown (not a background tab or a hidden app). */
const usePageVisible = () => useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible");

/** Rows before the sidebar's "New session", each a list item (`sidebar-start:<name>`, e.g. the Familiar's). */
const startRows = <SlotList prefix="sidebar-start" />;
/** Icon buttons at the footer's end, before the theme switch (`sidebar-actions:<name>`, e.g. the Settings gear). */
const actions = <SlotList prefix="sidebar-actions" />;
/** Icon buttons in the header, before the collapse button (`sidebar-header:<name>`, e.g. the scope prompt's). */
const headerActions = <SlotList prefix="sidebar-header" />;

/** The sidebar's New session: the new-session screen, without the project or model chosen before. */
const newSession = () => startNewSession();

// What the other sessions want from the owner, for the menu button's badge (`MenuBadge`), which the top bars render
// outside the sidebar; published by the sidebar, which holds the rows. A new value only when it changed.
const wantingListeners = new Set<() => void>();
let wanting: Wanting = { count: 0, failed: false };
const subscribeWanting = (listener: () => void) => {
	wantingListeners.add(listener);
	return () => wantingListeners.delete(listener);
};
function publishWanting(next: Wanting): void {
	if (next.count === wanting.count && next.failed === wanting.failed) return;
	wanting = next;
	for (const listener of wantingListeners) listener();
}

/**
 * The sidebar, and the owner's actions on it: the session actions (rename, pin, archive and restore: the Session sheet
 * is rendered here, opened from the top bar's button), renaming a `/tree` branch (its sheet; the tree panel's command
 * menu opens it), a group's "+", New project, a rollup's options and collapsing rollups and groups. Each action shows
 * its effect at once (`useOptimisticCall`); a refused one rolls back and the toast says why.
 */
function Sidebar() {
	const connected = useConnected();
	const nav = useNavigation();
	const data = useSidebarData();
	const { route, catalog, owner, fail, list, edit, rows, answers, reads, marks, search, settings, changeSettings } =
		data;
	const { rollups, rollupsHeld, entries, context, view, onOpen, onRestore, guest } = data;
	// Sessions a plugin's sidebar entry shows (the Familiar's, a `sidebar-start` row) are left out of the rollups.
	const [apart, setApart] = useState<Readonly<Record<string, readonly string[]>>>({});
	const listApart = useCallback(
		(key: string, ids: readonly string[]) => setApart((current) => ({ ...current, [key]: ids })),
		[],
	);
	const drawerRows = useMemo<DrawerRows>(() => ({ sessions: rows, listApart }), [rows, listApart]);
	// Each live project's coordinator: its project's row stands for it, so it is left out of the rollups too. One
	// restored on its own while its project is archived has no row of its own: it shows as any member does then, in no
	// project.
	const coordinatorsHeld = useObject(ProjectCoordinators, owner ? {} : undefined);
	const coordinatorSessions = useReadable(kept(coordinatorsHeld)?.sessions);
	const { onSearch, projects } = data;
	const rolledUp = useMemo(() => {
		const standing = (projects ?? []).flatMap((project) => coordinatorSessions?.[project.name] ?? []);
		const hidden = new Set([...Object.values(apart).flat(), ...standing]);
		return hidden.size ? rows.filter((row) => !hidden.has(row.id)) : rows;
	}, [rows, apart, coordinatorSessions, projects]);
	// The owner's sessions are grouped by project: until the projects and their coordinators are known, they would all
	// show without one (a coordinator among its project's sessions), then jump into their places.
	const projectsUnknown = owner && (projects === undefined || coordinatorSessions === undefined);
	const sections = useMemo(
		() => (projectsUnknown ? [] : sectionsOf(rollups, rolledUp, context, view)),
		[projectsUnknown, rollups, rolledUp, context, view],
	);
	// A project's name opens its coordinator; the server makes or restores it first when it has to (one open per project
	// at a time, shown on its row). The page goes there only if the reader has not gone elsewhere meanwhile.
	const [opening, setOpening] = useState<ReadonlySet<string>>(NO_OPENING);
	const openingNow = useRef<ReadonlySet<string>>(NO_OPENING);
	const markOpening = useCallback((project: string, on: boolean) => {
		const next = new Set(openingNow.current);
		if (on) next.add(project);
		else next.delete(project);
		openingNow.current = next;
		setOpening(next);
	}, []);
	const coordinators = useMemo((): Coordinators | undefined => {
		if (!owner) return undefined;
		const byId = new Map(rows.map((row) => [row.id, row]));
		const rowOf = (project: string) => {
			const id = coordinatorSessions?.[project];
			return id === undefined ? undefined : byId.get(id);
		};
		return {
			rowOf,
			opening,
			onOpen: (project) => {
				const row = rowOf(project);
				if (row && row.archivedAt === null) return onOpen(row.id);
				const live = liveWith(coordinatorsHeld);
				if (!live) return fail(new Error("Not connected"));
				if (openingNow.current.has(project)) return;
				markOpening(project, true);
				const from = getNavigation().route;
				void live
					.open({ name: project }, BACKGROUND_CONTEXT)
					.then(({ id }) => {
						if (getNavigation().route === from) onOpen(id);
					})
					.catch(fail)
					.finally(() => markOpening(project, false));
			},
		};
	}, [owner, coordinatorSessions, rows, opening, coordinatorsHeld, onOpen, fail, markOpening]);
	useEffect(() => {
		if (list) rememberMains(list);
	}, [list]);
	// The open session's main conversation, shown on a visible page, is read through its latest answer.
	const visible = usePageVisible();
	const viewed = list?.find((session) => session.id === route.session);
	const shown = visible && route.conversation === viewed?.main ? route.session : undefined;
	const latest = shown ? (answers?.[shown] ?? 0) : 0;
	const read = shown ? (reads?.[shown] ?? 0) : 0;
	useEffect(() => {
		if (shown && marks && latest > read)
			void marks.markRead({ session: shown, through: latest }, BACKGROUND_CONTEXT).catch(() => {});
	}, [marks, shown, latest, read]);
	// A rebuild shows as running at once; it is long work (a job), so the sheet shows it running until it is done.
	const [rebuilds, reindex] = useOptimisticCall(
		useReadable(search?.rebuilds) ?? [],
		(list, session: string) => [
			...list.filter((each) => each.session !== session),
			{ session, phase: "running" as const },
		],
		fail,
	);
	// A branch's rename: a reference of its own (the change also reaches the session row).
	const host = useHost();
	const withTree = useCallback(
		(session: string, action: (tree: Ref<typeof SessionTree>) => Promise<unknown>) => {
			const held = host.hold(SessionTree, { session }, BACKGROUND_CONTEXT);
			return whenLive(held)
				.then(() => {
					const tree = live(held);
					if (!tree) throw new Error("Only the owner changes branches");
					return action(tree);
				})
				.finally(() => held.release());
		},
		[host],
	);
	// The Projects rollup's "+": the folder picker, then the sheet naming the project (each a layer over the drawer).
	const onNewProject = useCallback(
		() => openLayer(directoryPickerLayer(null, "~", PROJECT_FOLDER), { fromDrawer: true }),
		[],
	);
	// A branch's rename sheet: a layer "Rename branch…" opens (commands.tsx; the tree panel's branch labels target it).
	const branchSheet = useSheet(BRANCH_SHEET);
	const renaming = branchOf(branchSheet?.locator);
	const renamed = renaming && list?.find((each) => each.id === renaming.session);
	const branch = renamed?.branches.find((each) => each.conversation === renaming?.conversation);
	// A layer naming no branch of the loaded sessions (an old address, a branch of a deleted session) goes away.
	const staleBranchSheet = branchSheet !== undefined && list !== undefined && branch === undefined;
	useEffect(() => {
		if (staleBranchSheet) closeLayers();
	}, [staleBranchSheet]);
	const renameBranch = (session: Session, conversation: number, label: string | null) =>
		edit(
			{
				id: session.id,
				change: {
					branches: session.branches.map((each) =>
						each.conversation === conversation ? { ...each, label } : each,
					),
				},
			},
			() => withTree(session.id, (tree) => tree.rename({ conversation, label }, BACKGROUND_CONTEXT)),
		);
	const sessionSheet = useSheet("session");
	const { projectsHeld, archivedProjects, onAssign, onMoveProject, writable, onCancel, onArchive, onArchiveAgent } =
		data;
	/**
	 * A group's "+": a folder's new session starts in the folder; a project's joins the project (once it exists) and
	 * starts at its default place.
	 */
	const onNewIn = useCallback(
		(target: NewTarget) => {
			if (target.kind === "folder") return startNewSession({ location: { env: target.env, cwd: target.cwd } });
			const place = target.project.places[0];
			startNewSession({
				...(place ? { location: { env: place.env, cwd: place.path } } : {}),
				join: projectJoin(host, target.project.name),
			});
		},
		[host],
	);
	const onCollapse = useCallback(
		(key: string, collapsed: boolean) =>
			changeSettings({ collapsed: { ...settings.collapsed, [key]: collapsed } }, (live) =>
				live.setCollapsed({ key, collapsed }, BACKGROUND_CONTEXT),
			),
		[changeSettings, settings.collapsed],
	);
	const onOptions = useCallback(
		(key: string) => openLayer({ kind: "sheet", name: "sidebar-rollup", locator: key }, { fromDrawer: true }),
		[],
	);
	const ownerNewIn = owner ? onNewIn : undefined;
	const drop = useMemo(() => (owner ? { onAssign, onMoveProject } : undefined), [owner, onAssign, onMoveProject]);
	useEffect(() => publishWanting(wantingOf(rows, route.session)), [rows, route.session]);
	useEffect(
		() =>
			publishPage({
				rows: rolledUp,
				rollups,
				context,
				view,
				// A project's list and the sessions without one wait for the projects too, a rollup made from code for the
				// rollups: before them they would show the wrong sessions, or say the list is gone.
				// Every owner's list waits for the coordinators too: until then a coordinator would show as a session.
				loading: (page) =>
					!list ||
					(owner && coordinatorSessions === undefined) ||
					((page === OTHER || page.startsWith("project:")) && projectsUnknown) ||
					(page.startsWith("rollup:") && entries === undefined),
				connected,
				onOpen,
				onRestore,
				writable,
				onCancel,
				...(onArchive ? { onArchive } : {}),
				onArchiveAgent,
				...(onSearch ? { onSearch } : {}),
				...(ownerNewIn ? { onNewIn: ownerNewIn } : {}),
				archivedProjects,
				coordinators: coordinatorSessions ?? NO_COORDINATORS,
				...(owner ? { onAssign, onMoveProject } : {}),
			}),
		[
			rolledUp,
			rollups,
			context,
			view,
			list,
			owner,
			coordinatorSessions,
			projectsUnknown,
			entries,
			connected,
			onOpen,
			onRestore,
			writable,
			onCancel,
			onArchive,
			onArchiveAgent,
			onSearch,
			ownerNewIn,
			archivedProjects,
			onAssign,
			onMoveProject,
		],
	);
	const rollupSheet = useSheet("sidebar-rollup");
	const optionsOf = rollupSheet && sections.find((section) => section.key === rollupSheet.locator);
	const [refreshing, setRefreshing] = useState<string>();
	/** The options of a rollup made from code: its refresh, last check and failure, and Refresh now while connected. */
	const codeOf = (key: string): CodeSource | undefined => {
		const entry = entries?.find((each) => customKey(each.definition.key) === key);
		if (!entry) return undefined;
		const live = liveWith(rollupsHeld, "rollups");
		const refresh = () => {
			if (!live) return;
			setRefreshing(key);
			void live
				.refresh({ key: entry.definition.key }, BACKGROUND_CONTEXT)
				.catch(fail)
				.finally(() => setRefreshing(undefined));
		};
		return {
			refresh: entry.definition.refresh,
			checkedAt: entry.checkedAt,
			error: entry.error,
			refreshing: refreshing === key,
			...(live ? { onRefresh: refresh } : {}),
		};
	};
	const projectFolder = useSheet(PROJECT_FOLDER);
	// A project's Change default location… (project-commands.tsx): the picker, then the project's new default place.
	const projectLocation = useSheet(PROJECT_LOCATION);
	const locating = projectLocation && context.projects.find((project) => project.name === locatingProject());
	const withProjects = (action: (live: Ref<typeof Projects>) => Promise<unknown>) => {
		const live = liveWith(projectsHeld);
		return live ? action(live).catch(fail) : fail(new Error("Not connected"));
	};
	const newProject = useSheet(NEW_PROJECT);
	const newPlace = placeOf(newProject?.locator);
	/** Each step of New project is a layer over the rollup's options: Back returns to the previous one. */
	const pushLayer = (layer: Layer) => {
		const nav = getNavigation();
		void nav.push({ ...nav.route, layers: [...nav.route.layers, layer] });
	};
	const createProject = async (name: string, place: ProjectPlace) => {
		const live = liveWith(projectsHeld);
		if (!live) throw new Error("Not connected");
		await live.create({ name, place }, BACKGROUND_CONTEXT);
	};
	/** A rollup's options: its window, and moving it among the rollups with a heading (one without stays first). */
	const rollupActions = (key: string) => {
		const ordering = movable(rollups);
		const at = ordering.findIndex((rollup) => rollup.key === key);
		const move = (by: -1 | 1) => () => {
			const order = moved(ordering, key, by);
			changeSettings({ order }, (live) => live.setOrder({ order }, BACKGROUND_CONTEXT));
		};
		return {
			onWindow: (window: SidebarWindow) =>
				changeSettings({ windows: { ...settings.windows, [key]: window } }, (live) =>
					live.setWindow({ key, window }, BACKGROUND_CONTEXT),
				),
			onMove: {
				...(at > 0 ? { up: move(-1) } : {}),
				...(at >= 0 && at < ordering.length - 1 ? { down: move(1) } : {}),
			},
		};
	};
	return (
		<DrawerRowsContext.Provider value={drawerRows}>
			<SidebarView
				rows={rows}
				sections={sections}
				now={view.now}
				page={route.page}
				newSession={route.newSession === true}
				startRows={startRows}
				guest={guest}
				activeId={route.session}
				conversationId={route.conversation}
				connected={connected}
				onOpen={onOpen}
				onRestore={onRestore}
				writable={writable}
				onCancel={onCancel}
				onArchive={onArchive}
				onArchiveAgent={onArchiveAgent}
				onNew={newSession}
				onNewIn={ownerNewIn}
				onNewProject={owner && projectsHeld ? onNewProject : undefined}
				onOptions={owner ? onOptions : undefined}
				onCollapse={owner ? onCollapse : undefined}
				onPage={openPage}
				onCollapseSidebar={toggleSidebar}
				{...(drop ? { drop } : {})}
				{...(coordinators ? { coordinators } : {})}
				headerActions={headerActions}
				footerActions={actions}
			/>
			{optionsOf && (
				<RollupSheet
					key={optionsOf.key}
					section={optionsOf}
					code={codeOf(optionsOf.key)}
					now={view.now}
					{...(optionsOf.key === PROJECTS
						? { onNewProject: () => pushLayer(directoryPickerLayer(null, "~", PROJECT_FOLDER)) }
						: {})}
					{...rollupActions(optionsOf.key)}
					onClose={closeLayers}
				/>
			)}
			{projectFolder && (
				<DirectoryPicker
					sheet={PROJECT_FOLDER}
					title="Project folder"
					sessions={list}
					env={null}
					value="~"
					onChange={(env, path) => pushLayer(newProjectLayer({ env, path }))}
					onClose={closeLayers}
				/>
			)}
			{projectLocation && locating && (
				<DirectoryPicker
					sheet={PROJECT_LOCATION}
					title={`Default location of ${locating.name}`}
					sessions={list}
					env={locating.places[0]?.env ?? null}
					value={locating.places[0]?.path ?? "~"}
					onChange={(env, path) => {
						closeLayers();
						void withProjects((live) =>
							live.locate({ name: locating.name, place: { env, path } }, BACKGROUND_CONTEXT),
						);
					}}
					onClose={closeLayers}
				/>
			)}
			{newProject && newPlace && (
				<NewProjectSheet
					key={newProject.locator}
					place={newPlace}
					taken={[...context.projects, ...archivedProjects].map((project) => project.name)}
					onCreate={(name) => createProject(name, newPlace)}
					onClose={closeLayers}
				/>
			)}
			{catalog && renamed && branch && (
				<BranchSheet
					title={renamed.title}
					conversation={branch.conversation}
					label={branch.label}
					onSave={(label) => renameBranch(renamed, branch.conversation, label)}
					// Only the sheet closes: a phone's drawer it was opened over stays open.
					onClose={closeTopLayer}
				/>
			)}
			{sessionSheet && catalog && viewed && route.conversation === viewed.main && (
				<SessionSheet
					session={viewed}
					onClose={closeLayers}
					onRename={(title) =>
						edit({ id: viewed.id, change: { title } }, () =>
							catalog.rename({ id: viewed.id, title }, BACKGROUND_CONTEXT),
						)
					}
					onPin={() =>
						edit({ id: viewed.id, change: { pinned: !viewed.pinned } }, () =>
							catalog.pin({ id: viewed.id, pinned: !viewed.pinned }, BACKGROUND_CONTEXT),
						)
					}
					onShare={() => openLayer({ kind: "sheet", name: "share" })}
					onCwd={() => openLayer(directoryPickerLayer(viewed.env ?? null, viewed.cwd))}
					reindex={rebuilds.find((each) => each.session === viewed.id)}
					onReindex={
						search &&
						(() => reindex(viewed.id, () => search.rebuildIndex({ session: viewed.id }, BACKGROUND_CONTEXT)))
					}
					onArchive={() => {
						closeLayers();
						void nav.replace(NEW_SESSION);
						edit({ id: viewed.id, change: { archivedAt: Date.now() } }, () =>
							catalog.archive({ id: viewed.id }, BACKGROUND_CONTEXT),
						);
					}}
				/>
			)}
		</DrawerRowsContext.Provider>
	);
}

/** A rollup's or a group's list in the main area (`Route.page`), from the sidebar's data (`publishPage`). */
function SectionPage() {
	const route = useRoute();
	const data = usePageData();
	const page = route.page;
	const list = useMemo(
		() => data && page !== undefined && listPageOf(page, data.rollups, data.rows, data.context, data.view),
		[data, page],
	);
	if (!data || page === undefined) return null;
	return (
		<ListPage
			key={page}
			page={page}
			data={list || undefined}
			loading={data.loading(page)}
			connected={data.connected}
			actions={{
				conversationId: route.conversation,
				now: data.view.now,
				onOpen: data.onOpen,
				onRestore: data.onRestore,
				writable: data.writable,
				onCancel: data.onCancel,
				...(data.onArchive ? { onArchive: data.onArchive } : {}),
				onArchiveAgent: data.onArchiveAgent,
			}}
			{...(data.onSearch ? { onSearch: data.onSearch } : {})}
			{...(data.onNewIn ? { onNewIn: data.onNewIn } : {})}
			archivedProjects={data.archivedProjects}
		/>
	);
}

/**
 * The menu button's badge (the `menu-badge` slot): how many other sessions want the owner (a failure or an unread
 * answer), in the error colour when one failed, else the unread blue. Steady: only working moves in the sidebar.
 */
function MenuBadge() {
	const { count, failed } = useSyncExternalStore(subscribeWanting, () => wanting);
	if (count === 0) return null;
	return (
		<span
			className={`menu-badge ${failed ? "failed" : ""}`}
			title={failed ? `${count} want you, a failure among them` : `${count} with a new answer`}
		>
			{count}
		</span>
	);
}

/** The top bar's button that opens the Session sheet (the drawer renders the sheet, where the rows are). */
function SessionOptions() {
	const route = useRoute();
	const rows = useReadable(liveWith(useObject(Sessions, {}), ...SESSIONS_OWNER)?.sessions);
	const session = rows?.find((row) => row.id === route.session);
	if (!session || route.conversation !== session.main) return null;
	return (
		<button
			type="button"
			className="icon-button"
			aria-label="Session options"
			onClick={() => openLayer({ kind: "sheet", name: "session" })}
		>
			<MoreIcon />
		</button>
	);
}

export default defineFacet((host) => {
	contribute(host, "p2.web-sessions", (self) => {
		self.contribute(Slots, {
			sidebar: Sidebar,
			page: SectionPage,
			"session-options": SessionOptions,
			"menu-badge": MenuBadge,
		});
		self.contribute(Commands, { ...SESSION_COMMANDS, ...PROJECT_COMMANDS });
		self.contribute(CommandPages, { ...SESSION_PAGES, ...PROJECT_PAGES });
		self.contribute(CommandSearches, { sessions: SESSION_SEARCH });
	});
});
