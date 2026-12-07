// The TUI transcript component: a render whose callbacks (onTop, onMissingAnchor, onVisibleGap) sync the transcript
// synchronously (store change -> runtime.changed() -> sync) must finish on the views it rendered.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type EntryId, type EntryRecord, ROOT_CONVERSATION_ID } from "@nycode/durable";
import { ScrollView } from "@nycode/tui";
import { TranscriptView } from "../../../../src/tui/components/transcript/transcript.ts";
import { ThemeRef } from "../../../../src/tui/theme/ref.ts";
import { BUILTIN_THEMES, createTheme } from "../../../../src/tui/theme/theme.ts";
import { buildTranscript } from "../../../../src/web/chat/transcript.ts";
import { wholeView } from "../../../fixtures/transcript/whole-view.ts";

const user = (id: number): EntryRecord =>
	({
		id: id as EntryId,
		conversationId: ROOT_CONVERSATION_ID,
		kind: "nycode.user",
		model: [{ role: "user", content: `message ${id}`, timestamp: id }],
	}) as EntryRecord;
const transcriptOf = (ids: number[]) =>
	buildTranscript(
		wholeView({
			conversation: { id: ROOT_CONVERSATION_ID } as Parameters<typeof wholeView>[0]["conversation"],
			entries: ids.map(user),
			docs: {},
		}),
	);

test("a render whose onTop syncs a longer transcript does not crash", () => {
	const view = new TranscriptView(
		{
			theme: new ThemeRef(createTheme(BUILTIN_THEMES.dark!, "truecolor")),
			keyText: () => "ctrl+o",
			requestRender: () => {},
			cwd: "/work",
			markdownTransformers: [],
			toolRenderers: () => undefined,
			entryRenderers: new Map(),
		},
		{ expanded: false, showThinking: false },
	);
	const scroll = new ScrollView(view, { follow: "end" });
	view.attach(scroll);
	view.sync({ ...transcriptOf([1]), earlier: true });
	// Everything fits: the viewport is at the top, so render asks for older history.
	scroll.updateLayout(1, 40, () => {});
	let synced = false;
	view.onTop = () => {
		if (synced) return;
		synced = true;
		// As `loadEarlier` does through the store and runtime listeners, before the render returns.
		view.sync(transcriptOf([1, 2, 3, 4]));
	};
	view.render(80);
	assert.equal(synced, true);
	assert.match(view.render(80).join("\n"), /message 4/);
});

test("onTop does not retrigger a render loop when earlier is false or while the same top page is loading", () => {
	const makeView = () => {
		const view = new TranscriptView(
			{
				theme: new ThemeRef(createTheme(BUILTIN_THEMES.dark!, "truecolor")),
				keyText: () => "ctrl+o",
				requestRender: () => {},
				cwd: "/work",
				markdownTransformers: [],
				toolRenderers: () => undefined,
				entryRenderers: new Map(),
			},
			{ expanded: false, showThinking: false },
		);
		const scroll = new ScrollView(view, { follow: "end" });
		view.attach(scroll);
		return { view, scroll };
	};

	// Short transcript with no earlier history: repeated renders at scrollTop 0 must not call onTop.
	{
		const { view, scroll } = makeView();
		view.sync(transcriptOf([1, 2]));
		scroll.updateLayout(10, 40, () => {});
		let topCalls = 0;
		view.onTop = () => {
			topCalls++;
		};
		view.render(80);
		view.render(80);
		assert.equal(topCalls, 0);
	}

	// Transcript with earlier history: fires once at top, does not loop on re-renders while loading,
	// fires again once an older page changes the top item, and stops once earlier becomes false.
	{
		const { view, scroll } = makeView();
		view.sync({ ...transcriptOf([20, 21]), earlier: true });
		scroll.updateLayout(10, 40, () => {});
		let topCalls = 0;
		view.onTop = () => {
			topCalls++;
		};
		view.render(80);
		assert.equal(topCalls, 1);
		// Re-render while loadEarlier is still in flight (same top item, still earlier: true): no second call.
		view.sync({ ...transcriptOf([20, 21]), earlier: true });
		view.render(80);
		assert.equal(topCalls, 1);

		// Older page arrives and more history still exists: fires once for the new top item.
		view.sync({ ...transcriptOf([10, 11, 20, 21]), earlier: true });
		view.render(80);
		assert.equal(topCalls, 2);
		view.render(80);
		assert.equal(topCalls, 2);

		// Oldest page reached (earlier: false): never calls onTop again.
		view.sync(transcriptOf([1, 2, 10, 11, 20, 21]));
		view.render(80);
		view.render(80);
		assert.equal(topCalls, 2);
	}

	// Visible gaps still trigger onVisibleGap even when earlier is false.
	{
		const { view, scroll } = makeView();
		const base = transcriptOf([1, 5]);
		const gap = {
			type: "gap" as const,
			key: "gap-2-4",
			gap: { kind: "gap" as const, after: 1 as EntryId, upTo: 5 as EntryId },
			loading: false,
		};
		view.sync({ ...base, items: [base.items[0]!, gap, base.items[1]!] });
		scroll.updateLayout(10, 40, () => {});
		let gaps = 0;
		view.onVisibleGap = () => {
			gaps++;
		};
		view.render(80);
		assert.equal(gaps, 1);
	}
});
