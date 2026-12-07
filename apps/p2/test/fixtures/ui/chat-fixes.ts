// Browser fixture for S07G3R2-001 (Clamped resize remeasure), S07G3R2-002 (revealEntry ordering),
// and S07G3R2-003 (attachment look-alikes stay literal unless in message attachmentIds).
import type { ConversationView } from "@nycode/durable";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { revealEntry } from "../../../src/web/chat/messages/reveal.ts";
import { buildTranscript } from "../../../src/web/chat/transcript.ts";
import { TranscriptFixture } from "../transcript/transcript.ts";
import { wholeView } from "../transcript/whole-view.ts";

const style = document.createElement("style");
style.textContent = `
	html, body { margin: 0; font: 16px/1.5 sans-serif; }
	.scroller { height: 100dvh; overflow-y: auto; }
	.incoming-body.clamped { max-height: 12em; overflow: hidden; }
`;
document.head.append(style);

const copied: string[] = [];
Object.defineProperty(navigator, "clipboard", {
	configurable: true,
	value: {
		writeText: async (value: string) => {
			copied.push(value);
		},
	},
});

const host = document.createElement("div");
host.id = "chat-fixture-root";
host.style.width = "800px";
document.body.replaceChildren(host);
const root = createRoot(host);

const pendingReveals = new Map<number, { resolve: (loaded: boolean) => void }>();

Object.assign(window, {
	chatFix: {
		copied,
		show(view: ConversationView) {
			root.render(createElement(TranscriptFixture, { transcript: buildTranscript(wholeView(view)) }));
		},
		setWidth(px: number) {
			host.style.width = `${px}px`;
		},
		startReveal(entryId: number): Promise<boolean> {
			return revealEntry(
				entryId,
				(id) =>
					new Promise<boolean>((resolve) => {
						pendingReveals.set(id, { resolve });
					}),
			);
		},
		finishReveal(entryId: number, loaded: boolean) {
			const deferred = pendingReveals.get(entryId);
			if (!deferred) throw new Error(`no pending reveal for ${entryId}`);
			pendingReveals.delete(entryId);
			deferred.resolve(loaded);
		},
	},
});
