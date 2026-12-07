// The sheets on the page in a browser, on the base probe (`test/plugins/base-probe/`), at the phone's and the
// desktop's width (`sheet.test.ts` has the coordinator on a recorded window): `useSheet` with `SheetFrame`, the history's
// part, a close's traversal, the person's own moves. Skipped without `P4_BROWSER_TESTS=1` and `CHROMIUM_BIN`.

import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/p4/v1";
import { BROWSER_SKIP, DESKTOP, type OpenedPage, openPage, PHONE, SHOTS } from "@earendil-works/p4/v1/testing";
import { SHEET_STATE } from "../../../src/api/v1/page/sheet.ts";
import { HOLD_TRAVERSALS, TRACK_TRAVERSALS, TRAVERSALS_SETTLED } from "../../held-traversals.ts";
import { eventually } from "../../until.ts";

describe("sheets on the page", { skip: BROWSER_SKIP }, () => {
	for (const viewport of [DESKTOP, PHONE]) {
		const form = viewport.phone ? "drawer" : "modal";
		it(`open and close through the history (${form})`, async () => {
			const page = await openPage(
				{
					plugins: ["test/plugins/base-probe"],
					leaveOut: ["chrome"],
					as: { kind: "person", id: "anna", name: "Anna" },
					viewport,
				},
				context,
			);
			const { browser } = page;
			const shown = (selector: string) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
			const gone = (selector: string) => `document.querySelector(${JSON.stringify(selector)}) === null`;
			try {
				await page.open("/w/nycode?probe=sheets");
				const base = (await browser.history()).index;
				// Two components with one id: only the one asked opens.
				await browser.click(`[data-owner="a"] [data-open]`);
				await browser.wait(shown(`[data-sheet="a"]`));
				assert.equal(await browser.evaluate(gone(`[data-sheet="b"]`)), true);
				assert.equal(
					await browser.evaluate(`document.querySelector("[data-sheet-frame]").dataset.sheetFrame`),
					form,
				);
				await browser.settled(`[data-sheet-frame]`);
				await browser.screenshot(join(SHOTS, `sheet-${form}.png`));
				// Nested: one entry for both; the inner close closes only it; Back closes the whole stack; Forward reopens
				// nothing.
				await browser.click(`[data-sheet="a"] [data-open-over]`);
				await browser.wait(shown(`[data-sheet-over="a"]`));
				assert.equal((await browser.history()).index, base + 1, "the stack is one entry");
				await browser.settled(`[data-sheet-frame]:has([data-sheet-over])`);
				await browser.click(`[data-sheet-frame]:has([data-sheet-over]) [data-sheet-close]`);
				await browser.wait(gone(`[data-sheet-over="a"]`));
				assert.deepEqual(
					[await browser.evaluate(shown(`[data-sheet="a"]`)), (await browser.history()).index],
					[true, base + 1],
				);
				await browser.click(`[data-sheet="a"] [data-open-over]`);
				await browser.wait(shown(`[data-sheet-over="a"]`));
				await browser.back();
				await browser.wait(`${gone(`[data-sheet-over="a"]`)} && ${gone(`[data-sheet="a"]`)}`);
				await browser.forward();
				await eventually(
					async () => (await browser.history()).index,
					(index) => index === base,
				);
				assert.equal(await browser.evaluate(gone(`[data-sheet="a"]`)), true);
				// The close button and Escape go back over the sheet's entry.
				await browser.click(`[data-owner="a"] [data-open]`);
				await browser.wait(shown(`[data-sheet="a"]`));
				await browser.settled(`[data-sheet-frame]`);
				await browser.click(`[data-sheet-close]`);
				await browser.wait(gone(`[data-sheet="a"]`));
				await eventually(
					async () => (await browser.history()).index,
					(index) => index === base,
				);
				await browser.click(`[data-owner="b"] [data-open]`);
				await browser.wait(shown(`[data-sheet="b"]`));
				await browser.settled(`[data-sheet-frame]`);
				await browser.escape();
				await browser.wait(gone(`[data-sheet="b"]`));
				await eventually(
					async () => (await browser.history()).index,
					(index) => index === base,
				);
				// A reload on a sheet entry shows no stale sheet and goes back to its base entry.
				await browser.click(`[data-owner="a"] [data-open]`);
				await browser.wait(shown(`[data-sheet="a"]`));
				await browser.reload();
				await browser.wait(shown(`[data-owner="a"]`));
				assert.equal(await browser.evaluate(gone(`[data-sheet="a"]`)), true);
				await eventually(
					async () => (await browser.history()).index,
					(index) => index === base,
				);
				// A navigation from the sheet: the new page takes the sheet's entry; no sheet entry is left behind.
				await browser.click(`[data-owner="a"] [data-open]`);
				await browser.wait(shown(`[data-sheet="a"]`));
				await browser.click(`[data-sheet="a"] [data-finish]`);
				await browser.wait(`location.pathname === "/w/done"`);
				const after = await browser.history();
				assert.equal(after.index, base + 1);
				assert.deepEqual(after.urls.slice(base, base + 2), [
					`${page.origin}/w/nycode?probe=sheets`,
					`${page.origin}/w/done`,
				]);
				assert.deepEqual(browser.errors, []);
				assert.deepEqual(page.server.errors, []);
			} finally {
				await page.close(context);
			}
		});
	}

	// Astra's round-2 probe.
	it("an address replaced in place while a sheet is open keeps the sheet's entry: a reload returns to its base", async () => {
		const page = await openPage(
			{
				plugins: ["test/plugins/base-probe"],
				leaveOut: ["chrome"],
				as: { kind: "person", id: "anna", name: "Anna" },
				viewport: DESKTOP,
			},
			context,
		);
		const { browser } = page;
		try {
			await page.open("/w/nycode?probe=sheets");
			await browser.wait(`document.querySelector("[data-open]") !== null`);
			const key = await browser.evaluate<string>("history.state.p4entry");
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click(`[data-sheet="a"] [data-normalize]`);
			await browser.wait(`location.search.endsWith("v=canonical")`);
			assert.deepEqual(
				await browser.evaluate(`[history.state.p4entry, history.state.${SHEET_STATE} !== undefined]`),
				[key, true],
			);
			await browser.reload();
			await browser.wait(`document.querySelector("[data-open]") !== null`);
			await eventually(
				async () => (await browser.history()).index,
				(index) => index === base,
			);
			assert.equal(await browser.evaluate(`document.querySelector("[data-sheet]") === null`), true);
			assert.deepEqual(browser.errors, []);
		} finally {
			await page.close(context);
		}
	});
});

/** Clicks each of `selectors` in one task: every step after the first lands inside a close's traversal. */
const inOneTask = (...selectors: readonly string[]) =>
	selectors.map((selector) => `document.querySelector(${JSON.stringify(selector)}).click();`).join(" ");

// Astra, ERNDL-1271 polish rounds 2 to 5: steps landing inside the history's waits, at the owner's boundaries.
describe("sheets on the page, inside a close's traversal", { skip: BROWSER_SKIP }, () => {
	/** The base probe's sheets page at the phone's width, settled. */
	const probe = async (fn: (page: OpenedPage) => Promise<void>) => {
		const page = await openPage(
			{
				plugins: ["test/plugins/base-probe"],
				leaveOut: ["chrome"],
				as: { kind: "person", id: "anna", name: "Anna" },
				viewport: PHONE,
			},
			context,
		);
		try {
			await page.open("/w/nycode?probe=sheets");
			await page.browser.wait(`document.querySelector("[data-open]") !== null`);
			await page.browser.evaluate(TRACK_TRAVERSALS);
			await fn(page);
			assert.deepEqual(page.browser.errors, []);
		} finally {
			await page.close(context);
		}
	};

	it("two replaces during a stack's close land on the base entry in the order asked", async () => {
		await probe(async ({ browser }) => {
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.settled("[data-sheet-frame]");
			await browser.evaluate(inOneTask("[data-sheet-close]", "[data-replace-twice]"));
			await browser.wait("history.state?.p4sheet === undefined");
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.equal(await browser.evaluate("location.search"), "?probe=sheets&v=2");
		});
	});

	it("an owner unmounted with two sheets open leaves the stack's entry", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click("[data-open-over]");
			await browser.wait(
				`history.state?.p4sheet !== undefined && document.querySelector("[data-sheet-over]") !== null`,
			);
			await browser.evaluate(inOneTask("[data-unmount]"));
			await browser.wait(`document.querySelector("[data-unmounted]") !== null`);
			await browser.wait("history.state?.p4sheet === undefined");
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.deepEqual(
				[(await browser.history()).index, await browser.evaluate("history.state?.p4sheet ?? null")],
				[base, null],
			);
		});
	});

	// Astra, ERNDL-1271 polish round 3: the upper sheet's close, landing on the lower's entry after Finish closed it,
	// was repaired behind Finish's push and took the page back. Now the upper's close moves nothing.
	it("a navigation from the lower sheet right after the upper's close takes the stack's entry, Back the page it left", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click("[data-open-over]");
			await browser.wait(`document.querySelector("[data-sheet-over]") !== null`);
			await browser.evaluate(
				inOneTask("[data-sheet-frame]:has([data-sheet-over]) [data-sheet-close]", "[data-finish]"),
			);
			await browser.wait(`location.pathname === "/w/done"`);
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.deepEqual(
				[await browser.evaluate("location.pathname"), (await browser.history()).index],
				["/w/done", base + 1],
			);
			await browser.back();
			await browser.wait(`location.search === "?probe=sheets"`);
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.deepEqual(
				[(await browser.history()).index, await browser.evaluate("history.state?.p4sheet ?? null")],
				[base, null],
			);
		});
	});

	// Astra, ERNDL-1271 polish round 5: a navigation over a waiting open went back to the page before.
	it("a navigation over a sheet still waiting to open: Back is the page the navigation left", async () => {
		await probe(async ({ browser }) => {
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.settled("[data-sheet-frame]");
			await browser.evaluate(inOneTask("[data-sheet-close]", `[data-owner="b"] [data-open]`, "[data-push-twice]"));
			await browser.wait(`location.search.endsWith("newest=1")`);
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.equal(await browser.evaluate(`document.querySelector("[data-sheet-frame]") === null`), true);
			await browser.back();
			await browser.wait(`location.pathname === "/first"`);
			await browser.back();
			await browser.wait(`location.search === "?probe=sheets"`);
			assert.equal(await browser.evaluate("history.state?.p4sheet ?? null"), null);
		});
	});

	// Astra, ERNDL-1271 polish round 2: a reload while moves waited behind a close.
	it("a reload while two pushes wait behind a close forgets them: the page is back on its base entry", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.settled("[data-sheet-frame]");
			await browser.evaluate(HOLD_TRAVERSALS);
			await browser.evaluate(inOneTask("[data-sheet-close]", "[data-push-twice]"));
			await browser.reload();
			await browser.wait(`document.querySelector("[data-open]") !== null && history.state?.p4sheet === undefined`);
			assert.deepEqual(
				[await browser.evaluate("location.search"), (await browser.history()).index],
				["?probe=sheets", base],
			);
		});
	});

	// Astra, ERNDL-1271 follow-up round 2: a state update was taken for the waiting sheet's push.
	it("a state update while a sheet waits to reopen is not its push: it opens on its own", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.settled("[data-sheet-frame]");
			await browser.evaluate(
				`${inOneTask("[data-sheet-close]", `[data-owner="a"] [data-open]`)} navigation.updateCurrentEntry({ state: { scroll: 200 } });`,
			);
			await browser.evaluate(TRAVERSALS_SETTLED);
			await browser.wait(`document.querySelector('[data-sheet="a"]') !== null`);
			assert.deepEqual(
				[(await browser.history()).index, await browser.evaluate("history.state?.p4sheet !== undefined")],
				[base + 1, true],
			);
		});
	});

	// Astra, ERNDL-1271 follow-up round 1: a canonicalization during the upper close made Finish replace the base.
	it("an address replaced in place after the upper sheet's close: the lower sheet's pick still keeps the base", async () => {
		await probe(async ({ browser, origin }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click("[data-open-over]");
			await browser.settled("[data-sheet-frame]:has([data-sheet-over])");
			await browser.evaluate(
				inOneTask(
					"[data-sheet-frame]:has([data-sheet-over]) [data-sheet-close]",
					"[data-normalize]",
					"[data-finish]",
				),
			);
			await browser.evaluate(TRAVERSALS_SETTLED);
			await browser.wait(`location.pathname === "/w/done"`);
			const after = await browser.history();
			// The base entry is the page left; the correction was asked of the stack's entry, which the pick took.
			assert.deepEqual(
				[after.index, after.urls[base], after.urls[base + 1]],
				[base + 1, `${origin}/w/nycode?probe=sheets`, `${origin}/w/done`],
			);
		});
	});

	// Astra, ERNDL-1271 follow-up round 1: reopening the lower sheet during both closes was taken by a landing.
	it("the lower sheet reopened during the stack's close opens on its own push", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click("[data-open-over]");
			await browser.settled("[data-sheet-frame]:has([data-sheet-over])");
			await browser.evaluate(
				inOneTask(
					"[data-sheet-frame]:has([data-sheet-over]) [data-sheet-close]",
					"[data-sheet-frame]:has([data-finish]) [data-sheet-close]",
					`[data-owner="a"] [data-open]`,
				),
			);
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.deepEqual(
				[
					(await browser.history()).index,
					await browser.evaluate("history.state?.p4sheet !== undefined"),
					await browser.evaluate(`document.querySelector('[data-sheet="a"]') !== null`),
				],
				[base + 1, true, true],
			);
		});
	});

	// Astra, ERNDL-1271 follow-up round 3 (a control): the Navigation API's state and the legacy state are apart.
	it("a state update or a redirect on a live nested stack leaves both sheets open", async () => {
		await probe(async ({ browser }) => {
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.click("[data-open-over]");
			await browser.settled("[data-sheet-frame]:has([data-sheet-over])");
			assert.deepEqual(
				await browser.evaluate(`(() => {
					navigation.updateCurrentEntry({ state: { scroll: 200 } });
					return [history.state?.scroll ?? null, history.state?.p4sheet !== undefined, navigation.currentEntry.getState().scroll, document.querySelector("[data-sheet-over]") !== null];
				})()`),
				[null, true, 200, true],
			);
			await browser.evaluate(`document.querySelector("[data-normalize]").click()`);
			assert.equal(
				await browser.evaluate(
					`history.state?.p4sheet !== undefined && document.querySelector("[data-sheet-over]") !== null`,
				),
				true,
			);
		});
	});

	it("both of two pushes during a stack's close are made, from the base entry", async () => {
		await probe(async ({ browser }) => {
			const base = (await browser.history()).index;
			await browser.click(`[data-owner="a"] [data-open]`);
			await browser.settled("[data-sheet-frame]");
			await browser.evaluate(inOneTask("[data-sheet-close]", "[data-push-twice]"));
			await browser.wait(`location.search.endsWith("newest=1")`);
			const after = await browser.history();
			assert.deepEqual([after.index, after.urls.length], [base + 2, base + 3]);
			await browser.back();
			await browser.wait(`location.pathname === "/first"`);
			await browser.back();
			await browser.wait(`location.search === "?probe=sheets"`);
		});
	});
});

/** The base probe's sheets page, and a later visit to it with its own address. */
const SHEETS_PAGE = "/w/nycode?probe=sheets";
const VISITED = `${SHEETS_PAGE}&visited=B`;

/** The probe's page is drawn. */
const PROBE_READY = `document.querySelector("[data-open]") !== null`;

// Astra, ERNDL-1271 follow-up round 5: the person's own moves around an open sheet, on the real history, no veto.
describe("sheets on the page, the person's own moves", { skip: BROWSER_SKIP }, () => {
	/** The base probe's sheets page (`SHEETS_PAGE`) at the phone's width, its history yet to come. */
	const onProbe = async (fn: (page: OpenedPage) => Promise<void>) => {
		const page = await openPage(
			{
				plugins: ["test/plugins/base-probe"],
				leaveOut: ["chrome"],
				as: { kind: "person", id: "anna", name: "Anna" },
				viewport: PHONE,
			},
			context,
		);
		try {
			await page.open(SHEETS_PAGE);
			await page.browser.wait(PROBE_READY);
			await fn(page);
			assert.deepEqual(page.browser.errors, []);
		} finally {
			await page.close(context);
		}
	};

	/** Opens sheet `a` on the page's entry; answers that entry's key, the stack's base. */
	const openSheet = async ({ browser }: OpenedPage): Promise<string> => {
		const base = await browser.evaluate<string>("navigation.currentEntry.key");
		await browser.click(`[data-owner="a"] [data-open]`);
		await browser.settled("[data-sheet-frame]");
		return base;
	};

	/** The probe's page with sheet `a` open: `fn` gets the base entry's key. */
	const withSheet = (fn: (page: OpenedPage, base: string) => Promise<void>) =>
		onProbe(async (page) => {
			const base = await openSheet(page);
			await page.browser.evaluate(TRACK_TRAVERSALS);
			await fn(page, base);
		});

	/** Back from a later document onto the stack's entry left behind, and on to its base. */
	const backToBase = async ({ browser }: OpenedPage, base: string) => {
		await browser.back();
		await browser.wait(PROBE_READY);
		// The browser may restore the document from its back-forward cache, sheet still open: its close goes back. A
		// fresh document goes back to the base itself.
		if (await browser.evaluate(`document.querySelector('[data-sheet="a"]') !== null`))
			await browser.click("[data-sheet-close]");
		await browser.wait(`navigation.currentEntry.key === ${JSON.stringify(base)}`);
	};

	/** The DevTools id of the entry the page is on, for a jump from the browser's history menu. */
	const entryId = async ({ browser }: OpenedPage): Promise<number> => {
		const { currentIndex, entries } = (await browser.call("Page.getNavigationHistory")) as {
			readonly currentIndex: number;
			readonly entries: readonly { readonly id: number }[];
		};
		return entries[currentIndex]!.id;
	};

	it("a close with a navigation waiting: Back, Back, then Forward reaches the navigation's page", async () => {
		await withSheet(async ({ browser }, base) => {
			await browser.evaluate(inOneTask("[data-sheet-close]", "[data-push-twice]"));
			await browser.evaluate(TRAVERSALS_SETTLED);
			await browser.wait(`location.search.endsWith("newest=1")`);
			await browser.back();
			await browser.wait(`location.pathname === "/first"`);
			await browser.back();
			await browser.wait(`navigation.currentEntry.key === ${JSON.stringify(base)}`);
			await browser.forward();
			await browser.wait(`location.pathname === "/first"`);
		});
	});

	it("a close with an open waiting: one entry for the new stack; a reload, then Forward, back to the keyed base", async () => {
		await withSheet(async ({ browser }, base) => {
			const key = await browser.evaluate<string>("history.state.p4entry");
			await browser.evaluate(inOneTask("[data-sheet-close]", `[data-owner="b"] [data-open]`));
			await browser.evaluate(TRAVERSALS_SETTLED);
			await browser.wait(`document.querySelector('[data-sheet="b"]') !== null`);
			assert.equal(await browser.evaluate("history.state.p4sheet.base"), base);
			await browser.reload();
			await browser.wait(
				`document.querySelector("[data-open]") !== null && navigation.currentEntry.key === ${JSON.stringify(base)}`,
			);
			await browser.evaluate(
				`window.landings = []; navigation.addEventListener("currententrychange", (event) => landings.push(event.navigationType))`,
			);
			await browser.forward();
			await browser.wait(`landings.length === 2 && navigation.currentEntry.key === ${JSON.stringify(base)}`);
			assert.equal(await browser.evaluate("history.state.p4entry"), key);
		});
	});

	it("an owner unmounted with both sheets: the page is back on its base entry with no marker", async () => {
		await withSheet(async ({ browser }, base) => {
			await browser.click("[data-open-over]");
			await browser.settled("[data-sheet-frame]:has([data-sheet-over])");
			await browser.evaluate(inOneTask("[data-unmount]"));
			await browser.wait(`document.querySelector("[data-unmounted]") !== null`);
			await browser.evaluate(TRAVERSALS_SETTLED);
			assert.deepEqual(
				[
					await browser.evaluate("navigation.currentEntry.key"),
					await browser.evaluate("history.state?.p4sheet ?? null"),
				],
				[base, null],
			);
		});
	});

	it("an address typed while a sheet is open: after Back to the base, Forward reaches the typed page", async () => {
		await withSheet(async (page, base) => {
			const { browser } = page;
			await browser.open(page.origin + VISITED);
			await browser.wait(`${PROBE_READY} && location.search.endsWith("visited=B")`);
			await backToBase(page, base);
			await browser.forward();
			await browser.wait(`location.search.endsWith("visited=B")`);
		});
	});

	// Astra, ERNDL-1271 follow-up round 6: a forward jump from the history menu loaded the stack's entry as a new
	// document, and its start went back to the base.
	for (const earlier of ["the same document", "another document"] as const)
		it(`a forward jump from ${earlier} onto a stack's entry left behind reaches the page after it`, async () => {
			await onProbe(async (page) => {
				const { browser } = page;
				const first = await entryId(page);
				if (earlier === "the same document") {
					await browser.click("[data-push-twice]");
					await browser.wait(`location.search.endsWith("newest=1")`);
				} else {
					await browser.open(`${page.origin}${SHEETS_PAGE}&second=1`);
					await browser.wait(PROBE_READY);
				}
				const base = await openSheet(page);
				const marked = await entryId(page);
				await browser.open(page.origin + VISITED);
				await browser.wait(PROBE_READY);
				await backToBase(page, base);
				await browser.call("Page.navigateToHistoryEntry", { entryId: first });
				await browser.wait(
					`location.pathname + location.search === ${JSON.stringify(SHEETS_PAGE)} && ${PROBE_READY}`,
				);
				await browser.call("Page.navigateToHistoryEntry", { entryId: marked });
				await browser.wait(`location.search.endsWith("visited=B")`);
			});
		});

	// Astra, ERNDL-1271 follow-up round 6: the page sees no entry of another site, so Forward past a stack's entry left
	// behind stops at its base (target §21 states it); the history menu still reaches the other site's page.
	it("another site's page after a stack's entry left behind: Forward goes to the base; the history menu reaches it", async () => {
		const site = createServer((_request, response) => {
			response.setHeader("content-type", "text/html");
			response.end('<p id="another-site">Another site</p>');
		});
		site.listen(0, "127.0.0.1");
		await once(site, "listening");
		const other = `http://127.0.0.1:${(site.address() as AddressInfo).port}/page`;
		try {
			await withSheet(async (page, base) => {
				const { browser } = page;
				await browser.open(other);
				await browser.wait(`document.querySelector("#another-site") !== null`);
				const away = await entryId(page);
				await backToBase(page, base);
				await browser.evaluate(
					`window.landings = 0; navigation.addEventListener("currententrychange", () => { window.landings += 1; })`,
				);
				await browser.forward();
				// Two landings: Forward's on the stack's entry, then the page's on its base.
				await browser.wait(`window.landings === 2 && navigation.currentEntry.key === ${JSON.stringify(base)}`);
				assert.equal((await browser.history()).urls.at(-1), other, "still in the history");
				await browser.call("Page.navigateToHistoryEntry", { entryId: away });
				await browser.wait(`document.querySelector("#another-site") !== null`);
			});
		} finally {
			site.closeAllConnections();
			await new Promise<void>((closed) => site.close(() => closed()));
		}
	});

	// Astra, ERNDL-1271 follow-up round 6: a control.
	it("a reload on a stack's entry left behind while Forward passes it goes to the base; Forward and Back then work", async () => {
		await withSheet(async (page, base) => {
			const { browser } = page;
			await browser.open(page.origin + VISITED);
			await browser.wait(PROBE_READY);
			await backToBase(page, base);
			await browser.evaluate(HOLD_TRAVERSALS);
			await browser.forward();
			await browser.wait("history.state?.p4sheet !== undefined");
			await browser.reload();
			await browser.wait(`${PROBE_READY} && navigation.currentEntry.key === ${JSON.stringify(base)}`);
			await browser.forward();
			await browser.wait(`location.search.endsWith("visited=B")`);
			await backToBase(page, base);
			assert.equal(await browser.evaluate("history.state?.p4sheet ?? null"), null);
		});
	});
});
