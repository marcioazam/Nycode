// Browser-only component fixture for WorkspacePanel (S07G3R1-001, S07G3R1-002):
// mounts WorkspacePanel with a controllable workspace stub, Navigation, and deferred onSend.
import type { Ref } from "@p2/app/v1";
import { Navigation } from "@p2/app/v1/web";
import { createElement, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Workspace } from "../../../plugins/workspace/contract.ts";
import type { WorkspaceQuery, WorkspaceResult } from "../../../plugins/workspace/env/protocol.ts";
import type { ReviewComment } from "../../../plugins/workspace/ui/file.tsx";
import { WorkspacePanel } from "../../../plugins/workspace/ui/Workspace.tsx";

type Deferred = {
	text: string;
	resolve: () => void;
	reject: (error: Error) => void;
};

type Harness = {
	queries: WorkspaceQuery[];
	pendingSends: Deferred[];
	setFiles: (names: string[]) => void;
	setConversation: (conversationId: number) => void;
	setTab: (tab: "files" | "comments") => void;
	resolveNextSend: () => void;
};

let fileNames = ["a.ts"];
const queries: WorkspaceQuery[] = [];
const pendingSends: Deferred[] = [];

const changesWatchable = {
	value: 0,
	watch: async () => ({
		value: 0,
		start: () => {},
		stop: () => {},
	}),
};

const workspaceStub = {
	changes: changesWatchable,
	query: async (value: WorkspaceQuery): Promise<WorkspaceResult> => {
		queries.push(value);
		switch (value.kind) {
			case "list":
				return {
					kind: "list",
					path: value.path,
					entries: fileNames.map((name) => ({ name, kind: "file", size: 24, mtimeMs: 0 })),
					truncated: false,
				};
			case "file":
				return {
					kind: "file",
					path: value.path,
					size: 24,
					binary: false,
					truncated: false,
					text: "const one = 1;\nconst two = 2;\nconst three = 3;\n",
				};
			case "status":
				return { kind: "status", repo: false };
			case "place":
				return { kind: "place", location: { env: null, cwd: "/tmp/ws" } };
			case "files":
				return { kind: "files", paths: [...fileNames], truncated: false };
			case "search":
				return { kind: "search", text: value.text, path: value.path ?? "", matches: [], truncated: false };
			case "diff":
				return { kind: "diff", path: value.path, full: false, patch: "", truncated: false };
			case "log":
				return { kind: "log", commits: [], more: false };
			case "commit":
				return {
					kind: "commit",
					commit: value.commit,
					author: "",
					time: 0,
					message: "",
					changes: [],
					truncated: false,
				};
		}
	},
	release: () => {},
} as unknown as Ref<typeof Workspace>;

const params = new URLSearchParams(location.search);
const initialTab = params.get("tab") === "comments" ? "comments" : "files";
const seeded = params.get("seed");
if (seeded === "comments") {
	const comments: ReviewComment[] = [
		{ id: "c1", path: "a.ts", view: "file", start: 1, end: 1, quote: "const one = 1;", text: "first comment" },
		{ id: "c2", path: "a.ts", view: "file", start: 2, end: 2, quote: "const two = 2;", text: "second comment" },
	];
	localStorage.setItem("nycode-review:s1:1", JSON.stringify(comments));
	const conv2: ReviewComment[] = [
		{ id: "other", path: "a.ts", view: "file", start: 1, end: 1, quote: "const one = 1;", text: "conv2 comment" },
	];
	localStorage.setItem("nycode-review:s1:2", JSON.stringify(conv2));
} else if (seeded === "three") {
	const comments: ReviewComment[] = [
		{ id: "c1", path: "a.ts", view: "file", start: 1, end: 1, quote: "const one = 1;", text: "first comment" },
		{ id: "c2", path: "a.ts", view: "file", start: 2, end: 2, quote: "const two = 2;", text: "second comment" },
		{ id: "c3", path: "a.ts", view: "file", start: 3, end: 3, quote: "const three = 3;", text: "third comment" },
	];
	localStorage.setItem("nycode-review:s1:1", JSON.stringify(comments));
	localStorage.removeItem("nycode-review:s1:2");
} else {
	localStorage.removeItem("nycode-review:s1:1");
	localStorage.removeItem("nycode-review:s1:2");
}

const nav = new Navigation("history");
void nav.replace({
	...nav.route,
	session: "s1",
	conversation: 1,
	workspace: { tab: initialTab, directory: "" },
});

let updateConversation: ((id: number) => void) | undefined;

const harness: Harness = {
	queries,
	pendingSends,
	setFiles: (names) => {
		fileNames = [...names];
	},
	setConversation: (conversationId) => {
		updateConversation?.(conversationId);
	},
	setTab: (tab) => {
		void nav.replace({
			...nav.route,
			workspace: { ...(nav.route.workspace ?? { tab: "files", directory: "" }), tab },
		});
	},
	resolveNextSend: () => {
		const next = pendingSends.shift();
		if (!next) throw new Error("no pending send");
		next.resolve();
	},
};
(window as unknown as { workspaceTest: Harness }).workspaceTest = harness;

function App() {
	const [conversationId, setConversationId] = useState(1);
	const [route, setRoute] = useState(() => nav.route);
	useEffect(() => {
		updateConversation = setConversationId;
		return nav.subscribe(() => setRoute({ ...nav.route }));
	}, []);
	const workspaceRoute = route.workspace ?? { tab: initialTab, directory: "" };
	return createElement(WorkspacePanel, {
		workspace: workspaceStub,
		nav,
		route: workspaceRoute,
		sessionId: "s1",
		conversationId,
		attached: true,
		cwd: "/tmp/ws",
		owner: true,
		onSend: (text: string) =>
			new Promise<void>((resolve, reject) => {
				pendingSends.push({ text, resolve, reject });
			}),
	});
}

const root = document.createElement("div");
root.style.width = "1000px";
root.style.height = "700px";
document.body.replaceChildren(root);
createRoot(root).render(createElement(App));
