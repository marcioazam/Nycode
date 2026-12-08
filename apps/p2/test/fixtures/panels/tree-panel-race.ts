// Browser fixture for S07R3-S1-F: TreePanel branch selection with a deferred `select` so tests can navigate away
// before the RPC settles and assert the stale completion does not yank the user back.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Sessions } from "../../../plugins/sessions/contract.ts";
import { SessionTree, type Tree } from "../../../plugins/tree/contract.ts";
import { TreePanel } from "../../../plugins/tree/ui/TreePanel.tsx";
import { getNavigation, HostContext } from "../../../src/runtime/web/web.tsx";
import { CommandTargetsContext } from "../../../src/web/command-menu/model/targets.ts";
import { ComposerState } from "../../../src/web/composer/composer-state.tsx";
import type { Route } from "../../../src/web/navigation/navigation.ts";

type DeferredSelect = {
	conversation: number;
	resolve: () => void;
	reject: (error: Error) => void;
};

const pendingSelects: DeferredSelect[] = [];

const treeData: Tree = {
	main: 2,
	current: 6,
	branches: [
		{ conversation: 1, label: null },
		{ conversation: 2, label: "Echo: first" },
	],
	nodes: [
		{ entry: 1, parent: null, role: "user", text: "first", conversation: 1 },
		{ entry: 2, parent: 1, role: "assistant", text: "Echo: first", conversation: 1 },
		{ entry: 3, parent: 2, role: "user", text: "second", conversation: 1 },
		{ entry: 4, parent: 3, role: "assistant", text: "Echo: second", conversation: 1 },
		{ entry: 5, parent: 2, role: "user", text: "other", conversation: 2 },
		{ entry: 6, parent: 5, role: "assistant", text: "Echo: other", conversation: 2 },
	],
};

const sessionsRow = {
	id: "s1",
	title: "Graph",
	main: 2,
	updatedAt: 1,
	branches: treeData.branches,
};

const liveState = {
	value: { kind: "live" as const },
	watch: async () => ({ value: { kind: "live" as const }, start: () => {}, stop: () => {} }),
};

const sessionsHandle = {
	variant: "owner",
	state: liveState,
	release: () => {},
	sessions: {
		value: [sessionsRow],
		watch: async () => ({ value: [sessionsRow], start: () => {}, stop: () => {} }),
	},
};

const treeHandle = {
	variant: "owner",
	state: liveState,
	release: () => {},
	tree: async () => treeData,
	select: ({ conversation }: { conversation: number }) =>
		new Promise<void>((resolve, reject) => {
			pendingSelects.push({ conversation, resolve, reject });
		}),
};

const host = {
	hold: (contract: unknown) => {
		if (contract === Sessions) return sessionsHandle;
		if (contract === SessionTree) return treeHandle;
		throw new Error("unexpected contract");
	},
} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

const nav = getNavigation();
void nav.replace({ session: "s1", conversation: 2, panel: "tree", layers: [] });

(
	window as unknown as {
		treeRace: {
			pendingSelects: DeferredSelect[];
			navigateTo: (route: Route) => Promise<void>;
			currentRoute: () => Route;
		};
	}
).treeRace = {
	pendingSelects,
	navigateTo: (route) => nav.push(route),
	currentRoute: () => nav.route,
};

const dock = document.createElement("div");
dock.id = "side-dock";
const root = document.createElement("div");
document.body.replaceChildren(root, dock);

createRoot(root).render(
	createElement(
		HostContext.Provider,
		{ value: host },
		createElement(
			CommandTargetsContext.Provider,
			{ value: {} },
			createElement(ComposerState, null, createElement(TreePanel, { session: "s1" })),
		),
	),
);
