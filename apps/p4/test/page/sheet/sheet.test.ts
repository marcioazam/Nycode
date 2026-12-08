// The sheet coordinator (`src/api/v1/page/sheet.ts`) on a recorded window (`recorded-window.ts`): the open sheets are one
// history entry. The first sheet pushes the stack's entry and shows once that push was made, a sheet above pushes
// nothing; an inner sheet's close closes only it and moves nothing, the last one's close hides it and goes back to the
// entry under the stack; Back off the stack's entry closes the whole stack; `close()` closes its owner's topmost sheet
// and those above it; a navigation with sheets open replaces the stack's entry at any depth (previous, A, B, no
// traversal); a stack's entry with no stack open is passed in the person's direction: Forward onto it, or a forward
// traversal loading a document on it, goes on to the entry after it (the last entry: under it), Back from a later page
// or a reload to the entry under it; the page's start
// keys the entry it settles on (under a keyed stack's entry, the base; an entry with its key gets no write); a state
// update or a redirect on the open stack's entry keeps the stack, and on a stack's entry left repairs nothing; a
// redirect while an inner sheet closes leaves the base alone; an open asked during a stack's close waits for its commit
// and shows on its own push, a state update meanwhile showing nothing; ids are their owner's; a second tap while the
// first push waits opens nothing, Back meanwhile drops it; a close while the first sheet waits leaves no entry;
// `release()` closes all of an owner's sheets and one waiting; an opener is told once when its sheet ended (closed,
// Back, a navigation, cancelled, ignored), and only once the operation ended: a navigation it asks follows the close,
// an open it asks is kept; its callback, and a waiting opening's, is held no longer than its sheet; a close tells only
// the closed sheets; callbacks closing the next sheet five deep each see the operation before; each callback on its
// own; an operation that threw leaves later callbacks coming; the person's Back during a stack's close leaves nothing
// shown and nothing moving later, a reload in it goes to the base; a navigation asked during a stack's close goes after
// it, from the base entry, and one over a first sheet still waiting ends it. In a browser, on the base probe
// (`test/plugins/base-probe/`), at the phone's and the desktop's width: `useSheet` with `SheetFrame` (a modal wide, a
// full-screen drawer narrow), two components with one id, an inner close, Back closing the stack, Forward, the close
// button, Escape, a reload on a stack's entry and a navigation from a sheet on the real history; an address replaced in
// place while a sheet is open keeps the stack's entry, so a reload still returns to its base. Inside a stack's close (a
// step asked in the same task as the close): two replaces land in the order asked, an owner unmounted with two sheets
// leaves the stack's entry, a navigation from the lower sheet takes the stack's entry, a navigation over a waiting
// open, a reload while pushes wait forgets them, both of two pushes are made, a state update while a sheet waits to
// reopen is not its push; a state update or a redirect on a live nested stack leaves both sheets open. Gone by
// construction since the stack is one entry, each still asked here where it can be: a state update taken for a sheet's
// push, a redirect during an inner close making the pick replace the base, a stale entry of the same id taking a
// waiting reopen, a deeper stack going back then pushing. Only the history owner touches navigation (target §21): no
// case here cancels or refuses a move. The person's own moves on the real history besides: a close with a navigation or
// an open waiting, then Back and Forward or a reload; an owner unmounted with both sheets; an address typed while a
// sheet is open, then Back and Forward reaching it; a forward jump from the history menu, from the same document or
// another, reaching the page after a stack's entry left behind; another site's page after it, out of Forward's reach
// (target §21's limit) but in the history menu's; a reload while Forward passes a stack's entry going to its base.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { historyOf } from "../../../src/api/v1/page/page-history.ts";
import { startHistoryOf } from "../../../src/api/v1/page/route.ts";
import { SHEET_STATE, SheetCoordinator, sheetsOf } from "../../../src/api/v1/page/sheet.ts";
import { collected } from "../../until.ts";
import { RecordedWindow, turn } from "./recorded-window.ts";

/** A recorded window on `urls` (the last current) with its coordinator. */
function sheetsOn(urls: readonly string[]): { readonly window: RecordedWindow; readonly sheets: SheetCoordinator } {
	const window = new RecordedWindow(urls.map((url) => ({ url })));
	return { window, sheets: sheetsOf(window) };
}

/** Opens `key`: shown in the same call (the stack's push made at once, or above an open stack). */
function opened(sheets: SheetCoordinator, key: string): void {
	sheets.open(key);
	assert.equal(sheets.isOpen(key), true, key);
}

/** Lets the owner's traversals land, a few rounds over. */
async function drained(): Promise<void> {
	for (let round = 0; round < 6; round++) await turn();
}

/** Runs `fn` with `console.error` collected (the owner's reports), restored however it ends. */
async function reporting(fn: (reported: unknown[]) => Promise<void> | void): Promise<void> {
	const reported: unknown[] = [];
	const error = console.error;
	console.error = (...args: unknown[]) => reported.push(args[0]);
	try {
		await fn(reported);
	} finally {
		console.error = error;
	}
}

const traversals = (window: RecordedWindow) => window.calls.filter((call) => call.startsWith("traverseTo")).length;

/** A navigation, as `navigate` makes it. */
const go = (window: RecordedWindow, url: string) => historyOf(window).push(url, () => ({}));

describe("a stack of sheets in one history entry", () => {
	it("the first sheet pushes the stack's entry and shows once it was made; a sheet above pushes nothing", () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:confirm");
		assert.deepEqual([window.entries.length, window.onStack()], [2, true]);
		opened(sheets, "q:picker");
		assert.deepEqual(
			[sheets.stack, window.entries.length, window.calls],
			[["p:confirm", "q:picker"], 2, ["pushState"]],
		);
	});

	it("an inner sheet's close closes only it and moves nothing; the last one's close goes back under the stack", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:confirm");
		opened(sheets, "q:picker");
		sheets.close("q");
		assert.deepEqual([sheets.stack, traversals(window)], [["p:confirm"], 0], "the inner close: memory only");
		sheets.close("p");
		assert.deepEqual(
			[sheets.stack, window.calls],
			[[], ["pushState", "traverseTo e0"]],
			"hidden, and gone back, at once",
		);
		await drained();
		assert.deepEqual([window.index, window.onStack(), sheets.stack], [0, false, []]);
	});

	it("Back off the stack's entry closes the whole stack, each opener told once", () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		const ended: string[] = [];
		sheets.open("p:confirm", () => ended.push("confirm"));
		sheets.open("q:picker", () => ended.push("picker"));
		window.traverse(-1);
		assert.deepEqual([sheets.stack, ended], [[], ["confirm", "picker"]]);
	});

	it("close() closes its owner's topmost sheet and every sheet above it", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:add");
		opened(sheets, "q:confirm");
		opened(sheets, "p:over");
		sheets.close("p");
		assert.deepEqual(sheets.stack, ["p:add", "q:confirm"]);
		sheets.close("p");
		sheets.close("q");
		await drained();
		assert.deepEqual([sheets.stack, traversals(window)], [[], 1], "one traversal, however many closes ask it");
		sheets.close("p");
		assert.equal(traversals(window), 1, "nothing open: nothing to close");
	});

	// Mario on his phone, ERNDL-1271: Chrome counts a push after a page-made Back as made without a tap.
	it("a navigation with sheets open replaces the stack's entry, at any depth: previous, A, B, with no traversal", () => {
		for (const depth of [1, 2]) {
			const { window, sheets } = sheetsOn(["/w/previous", "/w/a"]);
			const ended: string[] = [];
			sheets.open("p:confirm", () => ended.push("confirm"));
			if (depth === 2) sheets.open("q:picker", () => ended.push("picker"));
			go(window, "/w/b");
			assert.deepEqual(
				[window.urls(), window.index, window.onStack(), sheets.stack, ended.length, traversals(window)],
				[["/w/previous", "/w/a", "/w/b"], 2, false, [], depth, 0],
				`depth ${depth}`,
			);
			window.traverse(-1);
			assert.deepEqual([window.url, window.onStack()], ["/w/a", false], "Back is the page the navigation left");
		}
	});

	it("Forward or a reload onto a stack's entry with no stack open goes back to the entry under it", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:places");
		opened(sheets, "q:over");
		window.traverse(-1);
		window.traverse(1);
		await drained();
		assert.deepEqual([window.index, window.onStack(), sheets.stack], [0, false, []], "Forward");
		const marked = { view: "kept", [SHEET_STATE]: { base: "e1" } };
		const reloaded = new RecordedWindow([
			{ url: "/w/previous" },
			{ url: "/w/a", state: { view: "kept" } },
			{ url: "/w/a", state: marked },
		]);
		const fresh = sheetsOf(reloaded);
		await drained();
		assert.deepEqual([reloaded.index, reloaded.url, fresh.stack], [1, "/w/a", []], "a reload");
	});

	// Astra, ERNDL-1271 follow-up round 3: the keyed stack's entry hid an unkeyed base from the startup's keying.
	it("the page's start keys the entry it settles on: under a keyed stack's entry, the base; an entry with its key, no write", async () => {
		const window = new RecordedWindow([
			{ url: "/w/a", state: {} },
			{ url: "/w/a", state: { p4entry: "kept", [SHEET_STATE]: { base: "e0" } } },
		]);
		startHistoryOf(window);
		await drained();
		assert.deepEqual([window.index, typeof (window.history.state as { p4entry?: unknown }).p4entry], [0, "string"]);
		const keyed = new RecordedWindow([{ url: "/w/a", state: { p4entry: "k0" } }]);
		startHistoryOf(keyed);
		await drained();
		assert.deepEqual(keyed.calls, [], "no write");
	});

	// Astra, ERNDL-1271 follow-up round 5: Forward onto a stack's entry left behind was sent back, so the page after it
	// could not be reached.
	it("Forward onto a stack's entry left behind goes on to the page after it; the last entry, to its base", async () => {
		const window = new RecordedWindow(
			[{ url: "/w/a" }, { url: "/w/a", state: { [SHEET_STATE]: { base: "e0" } } }, { url: "/w/b" }],
			0,
		);
		const sheets = sheetsOf(window);
		window.traverse(1);
		await drained();
		assert.deepEqual([window.index, window.url, sheets.stack], [2, "/w/b", []], "on to the page after it");
		window.traverse(-1);
		await drained();
		assert.deepEqual([window.index, window.url], [0, "/w/a"], "Back onto it: to its base");
	});

	// Astra, ERNDL-1271 follow-up round 6: a forward history-menu jump from another document loads the stack's entry
	// afresh, and its start went back to the base.
	it("a document loaded on a stack's entry by a forward traversal goes on to the page after it; any other load, to its base", async () => {
		const entries = [
			{ url: "/w/x" },
			{ url: "/w/a" },
			{ url: "/w/a", state: { [SHEET_STATE]: { base: "e1" } } },
			{ url: "/w/b" },
		];
		const loads = [
			{ activation: { from: { index: 0 } }, url: "/w/b", case: "a forward jump" },
			{ activation: { from: { index: 3 } }, url: "/w/a", case: "Back" },
			{ activation: { from: null }, url: "/w/a", case: "from another site" },
			{ activation: { from: { index: 2 } }, url: "/w/a", case: "a reload" },
			{ activation: null, url: "/w/a", case: "no activation" },
		];
		for (const load of loads) {
			const window = new RecordedWindow(entries, 2, load.activation);
			const sheets = sheetsOf(window);
			await drained();
			assert.deepEqual([window.url, window.onStack(), sheets.stack], [load.url, false, []], load.case);
		}
		const last = new RecordedWindow(entries.slice(0, 3), 2, { from: { index: 0 } });
		sheetsOf(last);
		await drained();
		assert.deepEqual([last.index, last.url], [1, "/w/a"], "a forward jump onto the last entry: to its base");
	});

	it("Back from a later page onto a stack's entry left behind goes on to the entry under it", async () => {
		const window = new RecordedWindow([
			{ url: "/w/a" },
			{ url: "/w/a", state: { [SHEET_STATE]: { base: "e0" } } },
			{ url: "/w/b" },
		]);
		const sheets = sheetsOf(window);
		window.traverse(-1);
		await drained();
		assert.deepEqual([window.index, window.onStack(), sheets.stack], [0, false, []]);
	});

	// Astra, ERNDL-1271 follow-up round 2: `navigation.updateCurrentEntry` was taken for a sheet's push.
	it("a state update or a redirect on the open stack's entry keeps the stack; on a stack's entry left, they repair nothing", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:places");
		window.updateNavigationState();
		historyOf(window).replace("/w/a?canonical", (state) => ({ ...(state as object) }));
		assert.deepEqual([sheets.stack, window.url, window.onStack()], [["p:places"], "/w/a?canonical", true]);
		sheets.close("p");
		window.updateNavigationState();
		await drained();
		assert.deepEqual([traversals(window), window.index, sheets.stack], [1, 0, []]);
	});

	// Astra, ERNDL-1271 follow-up round 1: a redirect during the upper close made the lower sheet's pick replace the
	// base.
	it("a redirect while an inner sheet closes leaves the base alone: the pick takes the stack's entry", async () => {
		const { window, sheets } = sheetsOn(["/w/previous", "/w/a"]);
		opened(sheets, "p:lower");
		opened(sheets, "q:upper");
		sheets.close("q");
		historyOf(window).replace("/w/a?canonical", (state) => ({ ...(state as object) }));
		go(window, "/w/b");
		await drained();
		assert.deepEqual(
			[window.urls(), window.index, sheets.stack, traversals(window)],
			[["/w/previous", "/w/a", "/w/b"], 2, [], 0],
		);
	});

	// Astra, ERNDL-1271 follow-up rounds 1 and 2: a landing on an older entry, or a state update, took a waiting reopen.
	it("an open asked during a stack's close waits for its commit and shows on its own push; a state update meanwhile shows nothing", async () => {
		const { window, sheets } = sheetsOn(["/w/previous", "/w/a"]);
		opened(sheets, "a:lower");
		opened(sheets, "b:upper");
		sheets.close("b");
		sheets.close("a");
		let ended = 0;
		sheets.open("a:lower", () => {
			ended += 1;
		});
		window.updateNavigationState();
		const pushes = () => window.calls.filter((call) => call === "pushState").length;
		assert.equal(pushes(), 1, "not on a state update: its push still waits");
		await drained();
		assert.deepEqual([sheets.stack, window.index, window.onStack(), ended, pushes()], [["a:lower"], 2, true, 0, 2]);
	});

	it("keys sheets by owner: two owners with one id open apart; an open id opened again pushes nothing", () => {
		const window = new RecordedWindow([{ url: "/w/a", state: { view: "kept" } }]);
		const sheets = sheetsOf(window);
		opened(sheets, "r1:new-session");
		sheets.open("r1:new-session");
		assert.equal(window.entries.length, 2);
		assert.equal(sheets.isOpen("r2:new-session"), false);
		assert.deepEqual(window.history.state, { view: "kept", [SHEET_STATE]: { base: "e0" } });
	});

	// Astra, ERNDL-1271 polish round 1: a second tap queued a second open, which Back then replayed.
	it("a second tap while the first sheet's push waits opens nothing; Back meanwhile drops it, its opener told", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "o:first");
		sheets.close("o");
		const ended: string[] = [];
		sheets.open("p:places", () => ended.push("places"));
		sheets.open("p:places");
		sheets.open("q:other", () => ended.push("other"));
		window.traverse(-1);
		await drained();
		assert.deepEqual([sheets.stack, window.index, ended], [[], 0, ["other", "places"]]);
	});

	// Opus, ERNDL-1271 polish round 1: a close in the open's wait (an unmount's) left the entry.
	it("a close while the first sheet waits to open leaves no sheet and no entry", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:first");
		sheets.close("p");
		sheets.open("q:add");
		sheets.close("q");
		await drained();
		assert.deepEqual([sheets.stack, window.index, window.entries.length], [[], 0, 2]);
	});

	// Astra, ERNDL-1271 polish round 2: an owner unmounted with two sheets left a dead entry.
	it("release() closes all of an owner's sheets from its lowest, and one waiting; close() one", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:same");
		opened(sheets, "p:over");
		sheets.close("p");
		assert.deepEqual(sheets.stack, ["p:same"], "close(): the topmost only");
		opened(sheets, "q:mid");
		opened(sheets, "p:over");
		sheets.release("p");
		await drained();
		assert.deepEqual([sheets.stack, window.index], [[], 0]);
		opened(sheets, "r:x");
		sheets.close("r");
		sheets.open("p:waiting");
		sheets.release("p");
		await drained();
		assert.deepEqual([sheets.stack, window.index, window.entries.length], [[], 0, 2]);
	});

	// Astra, ERNDL-1271 polish rounds 2 and 3: a dialog cancelled or ignored before it showed kept its trigger dead.
	it("tells an opener once when its sheet ended: closed, Back, a navigation, cancelled, ignored", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		const ended: string[] = [];
		const open = (key: string) => sheets.open(key, () => ended.push(key));
		open("p:closed");
		sheets.close("p");
		await drained();
		open("q:back");
		window.traverse(-1);
		open("r:navigated");
		go(window, "/w/b");
		opened(sheets, "s:x");
		sheets.close("s");
		open("t:cancelled");
		open("u:ignored");
		open("t:cancelled");
		sheets.close("t");
		await drained();
		assert.deepEqual(ended, ["p:closed", "q:back", "r:navigated", "u:ignored", "t:cancelled"]);
	});

	// Astra, ERNDL-1271 polish round 4: a callback ran while its operation was mid-update.
	it("calls an opener back once the operation ended: a navigation it asks follows the close", async () => {
		const { window, sheets } = sheetsOn(["/prev", "/base"]);
		let ended = 0;
		sheets.open("p:1", () => {
			ended += 1;
			go(window, "/selected");
		});
		sheets.close("p");
		await drained();
		assert.deepEqual(
			[ended, window.url, window.urls(), sheets.stack],
			[1, "/selected", ["/prev", "/base", "/selected"], []],
		);
	});

	// Astra, ERNDL-1271 polish round 4: an open asked by a dropped opener was erased.
	it("keeps an open asked by the opener of an open the person's Back dropped; a later tap opens", async () => {
		const { window, sheets } = sheetsOn(["/prev", "/base"]);
		let first = 0;
		opened(sheets, "o:x");
		sheets.close("o");
		sheets.open("p:first", () => {
			first += 1;
			sheets.open("p:next");
		});
		window.traverse(-1);
		await drained();
		assert.deepEqual([first, sheets.isOpen("p:next")], [1, true]);
		sheets.release("p");
		await drained();
		sheets.open("q:usable");
		assert.equal(sheets.isOpen("q:usable"), true);
	});

	it("holds an opener's callback no longer than its sheet: released, it can be collected", async () => {
		const { sheets } = sheetsOn(["/prev", "/base"]);
		const start = () => {
			const owner = { ended: 0 };
			sheets.open("p:1", () => {
				owner.ended += 1;
			});
			sheets.release("p");
			return new WeakRef(owner);
		};
		const ref = start();
		await drained();
		assert.ok(await collected([ref]), "the released opener's callback outlives its sheet");
	});

	// Astra, ERNDL-1271 follow-up round 3 (a control): a released waiting opening's callback, with the page alive.
	it("holds a waiting first sheet's callback no longer than its opening, the coordinator alive", async () => {
		const { sheets } = sheetsOn(["/p"]);
		opened(sheets, "old:one");
		sheets.close("old");
		let ended = 0;
		const capture = () => {
			const owner = { n: 0 };
			sheets.open("wait:two", () => {
				owner.n += 1;
				ended += 1;
			});
			sheets.release("wait");
			return new WeakRef(owner);
		};
		const ref = capture();
		await turn();
		assert.ok(await collected([ref]), "the released opening's callback outlives it");
		await drained();
		assert.equal(ended, 1);
		opened(sheets, "third:yes");
	});

	it("tells only the closed sheets: one close at depth 32 compares nothing of the stack kept", async () => {
		const { sheets } = sheetsOn(["/prev", "/base"]);
		let ended = 0;
		for (let i = 0; i < 32; i++)
			sheets.open(`p${i}:s`, () => {
				ended += 1;
			});
		const includes = Array.prototype.includes;
		const filter = Array.prototype.filter;
		let scans = 0;
		Array.prototype.includes = function (...args) {
			scans += this.length;
			return includes.apply(this, args);
		};
		Array.prototype.filter = function (this: unknown[], ...args: Parameters<typeof filter>) {
			scans += this.length;
			return filter.apply(this, args);
		} as typeof filter;
		try {
			sheets.close("p31");
		} finally {
			Array.prototype.includes = includes;
			Array.prototype.filter = filter;
		}
		await drained();
		assert.deepEqual([sheets.stack.length, ended, scans], [31, 1, 0]);
	});

	// Astra, ERNDL-1271 polish round 5: a navigation over a sheet still waiting went back to the page before.
	it("a navigation over a first sheet still waiting ends it and goes back nowhere more", async () => {
		const { window, sheets } = sheetsOn(["/prev", "/a"]);
		opened(sheets, "p:old");
		sheets.close("p");
		let ended = 0;
		sheets.open("p:unshown", () => {
			ended += 1;
		});
		go(window, "/c");
		await drained();
		assert.deepEqual(
			[ended, window.url, window.urls(), sheets.stack, traversals(window)],
			[1, "/c", ["/prev", "/a", "/c"], [], 1],
		);
	});

	it("callbacks closing the next sheet, five deep, each see the operation before applied", async () => {
		const { window, sheets } = sheetsOn(["/prev", "/a"]);
		const seen: number[] = [];
		for (let i = 0; i < 5; i++)
			sheets.open(`p${i}:s`, () => {
				seen.push(sheets.stack.length);
				if (i > 0) sheets.close(`p${i - 1}`);
				else go(window, "/done");
			});
		sheets.close("p4");
		await drained();
		assert.deepEqual([seen, window.urls(), sheets.stack], [[4, 3, 2, 1, 0], ["/prev", "/a", "/done"], []]);
	});

	// Astra and Opus, ERNDL-1271 polish round 5: a throwing callback lost the ones after it.
	it("calls each callback on its own: a throwing opener or subscriber is reported, the others are still called", async () => {
		await reporting(async (reported) => {
			const { window, sheets } = sheetsOn(["/prev", "/a"]);
			const called: string[] = [];
			sheets.open("a:s", () => {
				called.push("a");
				throw new Error("an opener failed");
			});
			sheets.open("b:s", () => called.push("b"));
			sheets.subscribe(() => {
				called.push("subscriber 1");
				throw new Error("a subscriber failed");
			});
			sheets.subscribe(() => called.push("subscriber 2"));
			go(window, "/done");
			await drained();
			assert.deepEqual(
				[called, sheets.stack, window.url, reported.length],
				[["subscriber 1", "subscriber 2", "a", "b"], [], "/done", 2],
			);
		});
	});

	// Astra and Opus, ERNDL-1271 polish round 5: an operation that threw left the depth raised.
	it("goes on after an operation threw: its error is the caller's, later callbacks still come", async () => {
		const { window, sheets } = sheetsOn(["/prev", "/a"]);
		const failed = new Error("an entry's state could not be made");
		assert.throws(
			() =>
				historyOf(window).replace("/bad", () => {
					throw failed;
				}),
			(error) => error === failed,
		);
		let changes = 0;
		let ended = 0;
		sheets.subscribe(() => {
			changes += 1;
		});
		sheets.open("p:s", () => {
			ended += 1;
		});
		const shown = sheets.isOpen("p:s");
		sheets.close("p");
		await drained();
		assert.deepEqual([shown, changes, ended, window.onStack()], [true, 2, 1, false]);
	});

	it("Back during a stack's close leaves nothing shown and no traversal after it; a reload in it goes to the base", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:places");
		sheets.close("p");
		window.traverse(-1);
		await drained();
		assert.deepEqual([sheets.stack, window.index, traversals(window)], [[], 0, 1]);
		window.traverse(1);
		await drained();
		assert.deepEqual([sheets.stack, window.index], [[], 0], "Forward onto that entry: back to its base");
		opened(sheets, "p:places");
		sheets.close("p");
		const reloaded = new SheetCoordinator(window);
		await drained();
		assert.deepEqual([reloaded.stack, window.onStack()], [[], false]);
	});

	// Astra, ERNDL-1271 polish round 1: a click during a close was popped by the close's delayed go.
	it("a navigation asked during a stack's close goes after it, from the base entry: no entry left behind", async () => {
		const { window, sheets } = sheetsOn(["/w/a"]);
		opened(sheets, "p:places");
		sheets.close("p");
		go(window, "/w/a/child");
		await drained();
		assert.deepEqual([window.urls(), window.index, sheets.stack], [["/w/a", "/w/a/child"], 1, []]);
	});
});

describe("each window's coordinator", () => {
	// Opus's round-1 nit: a GC test per cache.
	it("is one per window, and goes with its window", async () => {
		let window: RecordedWindow | undefined = new RecordedWindow([{ url: "/a" }]);
		assert.equal(sheetsOf(window), sheetsOf(window));
		const refs = [new WeakRef(window), new WeakRef(sheetsOf(window))];
		window = undefined;
		assert.ok(await collected(refs), "the coordinator outlives its window");
	});
});
