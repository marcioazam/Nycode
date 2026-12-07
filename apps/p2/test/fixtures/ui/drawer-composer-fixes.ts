// Browser fixture for Batch D: S07R1-4 (DrawerPage smooth auto-scroll) and S07R3-9 (image preview URL revocation).
import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { Outbox } from "../../../plugins/chat/drafts/outbox.ts";
import {
	ComposerState,
	type PickedFile,
	referencedFiles,
	releaseFilePreviews,
	retainFilePreviews,
	useComposerState,
} from "../../../src/web/composer/composer-state.tsx";
import { Drawer } from "../../../src/web/elanor-extra/drawer.tsx";

const params = new URLSearchParams(location.search);
const mode = params.get("mode") ?? "drawer";
const root = document.createElement("div");
document.body.replaceChildren(root);

if (mode === "drawer") {
	const style = document.createElement("style");
	style.textContent = `
		body { margin: 0; }
		.el-drawer-page { height: 220px; overflow-y: auto; }
		.el-drawer-page-body { padding: 0; }
	`;
	document.head.append(style);

	let appendBlock: ((height: number) => void) | undefined;
	const scrollEvents: { top: number; remaining: number }[] = [];

	(
		window as unknown as {
			drawerTest: {
				append(height: number): void;
				scrollEvents: { top: number; remaining: number }[];
			};
		}
	).drawerTest = {
		append(height: number) {
			appendBlock?.(height);
		},
		scrollEvents,
	};

	function DrawerHarness() {
		const [blocks, setBlocks] = useState<number[]>([260]);
		appendBlock = (height: number) => setBlocks((current) => [...current, height]);
		return createElement(
			Drawer.Root,
			{ open: true },
			createElement(
				Drawer.Portal,
				null,
				createElement(
					Drawer.Viewport,
					null,
					createElement(
						Drawer.Popup,
						null,
						createElement(
							Drawer.Stack,
							null,
							createElement(
								Drawer.Page,
								{
									key: "p1",
									title: "Activity",
									follow: blocks.length,
									onScroll: (event) => {
										const el = event.currentTarget;
										scrollEvents.push({
											top: el.scrollTop,
											remaining: el.scrollHeight - el.clientHeight - el.scrollTop,
										});
									},
								},
								blocks.map((height, index) =>
									createElement(
										"div",
										{
											key: String(index),
											style: { height: `${height}px`, borderBottom: "1px solid #ccc" },
										},
										`Block ${index}`,
									),
								),
							),
						),
					),
				),
			),
		);
	}

	createRoot(root).render(createElement(DrawerHarness));
} else {
	const created: string[] = [];
	const revoked: string[] = [];
	const originalCreate = URL.createObjectURL.bind(URL);
	const originalRevoke = URL.revokeObjectURL.bind(URL);
	URL.createObjectURL = (blob: Blob | MediaSource) => {
		const url = originalCreate(blob);
		created.push(url);
		return url;
	};
	URL.revokeObjectURL = (url: string) => {
		revoked.push(url);
		originalRevoke(url);
	};

	const outbox = new Outbox({ shownAtMost: 60_000 });
	let latest:
		| (ReturnType<typeof useComposerState> & { restoreFiles?: (files: readonly PickedFile[]) => void })
		| undefined;
	let setMountedRef: ((value: boolean) => void) | undefined;

	(
		window as unknown as {
			composerTest: {
				created: string[];
				revoked: string[];
				pickImage(name: string): void;
				clearFiles(): void;
				files(): { key: string; name: string; preview?: string | undefined }[];
				sendThroughOutbox(refuse: boolean): void;
				settleOutbox(): void;
				unmount(): void;
			};
		}
	).composerTest = {
		created,
		revoked,
		pickImage(name: string) {
			latest?.addFiles([new File(["img"], name, { type: "image/png" })]);
		},
		clearFiles() {
			latest?.setFiles([]);
			latest?.setDraft("");
		},
		files() {
			return (latest?.files ?? []).map((file) => ({ key: file.key, name: file.file.name, preview: file.preview }));
		},
		sendThroughOutbox(refuse: boolean) {
			if (!latest) throw new Error("ComposerState not mounted");
			const text = latest.draft.trim() || "hello";
			const picked = referencedFiles(text, latest.files);
			outbox.connect({
				send: async () => {
					if (refuse) throw new Error("refused by server");
					return { submissionId: 1, after: 0 };
				},
				refused: () => refuse,
				restore: (message) => {
					if (latest?.restoreFiles) latest.restoreFiles(message.files);
					else latest?.setFiles((current) => [...message.files, ...current]);
					latest?.setDraft((current) => (current ? `${message.text} ${current}` : message.text));
				},
			});
			const id = crypto.randomUUID();
			retainFilePreviews(picked);
			outbox.add({
				id,
				text,
				files: picked,
				whenBusy: "steer",
				item: {
					type: "user",
					key: id,
					images: [],
					text,
					files: [],
				},
				release: () => releaseFilePreviews(picked),
			});
			latest.setDraft("");
			latest.setFiles([]);
		},
		settleOutbox() {
			outbox.settle(() => true);
		},
		unmount() {
			setMountedRef?.(false);
		},
	};

	function ComposerProbe() {
		const state = useComposerState();
		latest = state as typeof latest;
		return createElement("div", { className: "file-count" }, String(state.files.length));
	}

	function RootApp() {
		const [mounted, setMounted] = useState(true);
		setMountedRef = setMounted;
		return mounted ? createElement(ComposerState, null, createElement(ComposerProbe)) : null;
	}

	createRoot(root).render(createElement(RootApp));
}
