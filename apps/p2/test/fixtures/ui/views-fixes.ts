// Browser fixture for S07R3-5 (ChangesPane path boundary) and S07R1-6 (AnnotationLayer multi-touch & pointercancel).
import { createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import type { AnnotationInput } from "../../../plugins/views/contract.ts";
import { setAnnotateMode } from "../../../plugins/views/layout/layout-store.ts";
import { AnnotationLayer } from "../../../plugins/views/panes/annotate.tsx";
import { ChangesPane } from "../../../plugins/views/panes/panes.tsx";
import type { WorkspaceQuery, WorkspaceResult } from "../../../plugins/workspace/env/protocol.ts";
import { HostContext } from "../../../src/runtime/web/web.tsx";
import { ComposerState } from "../../../src/web/composer/composer-state.tsx";

const params = new URLSearchParams(location.search);
const mode = params.get("mode") ?? "changes";

if (mode === "changes") {
	const changes = [
		{ path: "src/foo/a.ts", status: "M." },
		{ path: "src/foo2/a.ts", status: "M." },
		{ path: "src/foo.bak", status: "M." },
		{ path: "src/foo", status: "M." },
	];
	const workspace = {
		variant: "reader",
		state: {
			value: { kind: "live" as const },
			watch: async () => ({ value: { kind: "live" as const }, start: () => {}, stop: () => {} }),
		},
		release: () => {},
		changes: {
			value: 1,
			watch: async () => ({ value: 1, start: () => {}, stop: () => {} }),
		},
		query: async (input: WorkspaceQuery): Promise<WorkspaceResult> => {
			if (input.kind === "status") return { kind: "status", repo: true, changes, truncated: false };
			if (input.kind === "diff")
				return { kind: "diff", path: input.path, full: false, patch: "+line\n", truncated: false };
			return { kind: "status", repo: true, changes, truncated: false };
		},
	};
	const emptyRegistry = new Map();
	const host = {
		hold: () => workspace,
		registry: async () => ({
			value: emptyRegistry,
			watch: async () => ({ value: emptyRegistry, start: () => {}, stop: () => {} }),
		}),
	} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];
	const item = params.get("item") ?? "src/foo";
	const root = document.createElement("div");
	document.body.replaceChildren(root);
	createRoot(root).render(
		createElement(
			HostContext.Provider,
			{ value: host },
			createElement(ChangesPane, {
				session: "s1",
				view: { id: "v1", kind: "changes", title: "Changes", focus: 1, created: 1, item },
				item,
				inline: false,
				editable: false,
				annotations: [],
				select: () => {},
			}),
		),
	);
} else {
	const saved: AnnotationInput[] = [];
	(window as unknown as { annotateTest: { saved: AnnotationInput[] } }).annotateTest = { saved };
	setAnnotateMode("draw");
	function AnnotateApp() {
		const container = useRef<HTMLDivElement>(null);
		const editor = {
			annotate: async (input: AnnotationInput) => {
				saved.push(input);
				return { id: `a${saved.length}` };
			},
			unannotate: async () => {},
		};
		return createElement(
			ComposerState,
			null,
			createElement(
				"div",
				{
					ref: container,
					style: { position: "relative", width: "400px", height: "300px" },
				},
				createElement(
					"div",
					{
						"data-view-pane": "transcript",
						style: { position: "absolute", inset: 0, width: "400px", height: "300px" },
					},
					"Hello transcript",
				),
				createElement(AnnotationLayer, {
					container,
					annotations: [],
					views: [],
					editor: editor as never,
				}),
			),
		);
	}
	const style = document.createElement("style");
	style.textContent = `.views-ink-input { position: absolute; inset: 0; width: 400px; height: 300px; touch-action: none; }`;
	document.head.append(style);
	const root = document.createElement("div");
	document.body.replaceChildren(root);
	createRoot(root).render(createElement(AnnotateApp));
}
