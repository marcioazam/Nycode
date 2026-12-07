// Browser-only component fixture, bundled by `Browser.loadFixture` into a disposable localhost page.
import type { ConversationView } from "@nycode/durable";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { buildTranscript } from "../../../src/web/chat/transcript.ts";
import { TranscriptFixture } from "../transcript/transcript.ts";
import { wholeView } from "../transcript/whole-view.ts";

const element = document.createElement("div");
document.body.replaceChildren(element);
const root = createRoot(element);
Object.assign(window, {
	showFailedTurn(view: ConversationView) {
		root.render(createElement(TranscriptFixture, { transcript: buildTranscript(wholeView(view)) }));
	},
});
