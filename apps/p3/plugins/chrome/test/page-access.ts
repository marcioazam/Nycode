import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@nycode/p3/v1";
import { scriptFaux } from "../../../test/support.ts";
import { eventually } from "../../../test/until.ts";
import { ThingsStore } from "../../things/contract.server.ts";
import { ThingKindsView } from "../../things/kind/kind.ts";
import { Workspace } from "../../things/workspace/workspace.ts";
import { DESKTOP, PHONE } from "./browser.ts";
import type { UsePage } from "./page-navigation.ts";

/** Sessions, people, invites and who may. */
export function registerAccessTests(usePage: UsePage): void {
	it("makes a guest's invite link in the invite dialog", async () => {
		const { browser, origin, press, shots } = usePage();
		await press("[data-invite-open]");
		await browser.settled("[data-invite-dialog]");
		await press('[data-invite-as="guest"]');
		await browser.type("[data-invite-name]", "Gus");
		await press("[data-invite-create]");
		await browser.wait(
			`document.querySelector("[data-invite-url]")?.value.startsWith(${JSON.stringify(`${origin}/_p3/invite#`)})`,
		);
		await shots("12-invite-desktop");
		await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
		await browser.wait(`document.querySelector("[data-invite-dialog]") === null`);
	});

	it("shows the person's own page at /me", async () => {
		const { browser, press, shots } = usePage();
		await press("[data-nav-me]");
		await browser.wait(`location.pathname === "/me" && document.querySelector("[data-me]")`);
		await shots("13-me-desktop");
	});

	it("makes a session through the picker and opens it from the navigator in its transcript view", async () => {
		const fixture = usePage();
		let { browser, origin, nycode, session, press, shots } = fixture;
		await browser.size(DESKTOP);
		await browser.open(`${origin}/w/${nycode}/settings`);
		await browser.wait(`document.querySelector('[data-settings="${nycode}"]')`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.settled("[data-add-thing-dialog]");
		await press('[data-add-offer="make:sessions.session"]');
		await browser.wait(`document.querySelector("[data-new-session]")`);
		await browser.type("[data-add-name]", "First steps");
		await shots("14-new-session-desktop");
		await press("[data-add-confirm-button]");
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
		const entry = `[...document.querySelectorAll('[data-nav-group="sessions"] [data-nav-workspace]')].find((e) => e.textContent === "First steps")`;
		await browser.wait(`${entry} !== undefined`);
		session = await browser.evaluate<string>(`${entry}.dataset.navWorkspace`);
		fixture.session = session;
		await press(`[data-nav-workspace="${session}"]`);
		await browser.wait(`document.querySelector('[data-session-view="${session}"] [data-transcript="writer"]')`);
		await browser.wait(`document.querySelector("[data-crumbs]")?.textContent.includes("First steps")`);
		await shots("15-session-desktop");
	});

	it("streams a scripted answer into the session's transcript", async () => {
		const { t, browser, session, shots } = usePage();
		const reply = { kind: "text" as const, text: "Hello from the faux model." };
		await scriptFaux(t.host, session, [{ when: "hello", reply: [reply] }], context);
		await browser.type("[data-message]", "hello there");
		await browser.enter();
		await browser.wait(`document.querySelector('[data-entry="user"] p')?.textContent === "hello there"`);
		await browser.wait(
			`[...document.querySelectorAll('[data-entry="assistant"]')].some((e) => e.textContent.includes("Hello from the faux model."))`,
		);
		await shots("16-answer-desktop");
		await browser.size(PHONE);
		await browser.wait(`document.querySelector('[data-transcript="writer"]')?.offsetParent !== null`);
		await shots("17-answer-phone");
		await browser.size(DESKTOP);
	});

	it("names every kind and its tick labels in words, never by their message keys", async () => {
		const { browser, origin, nycode, owner, session, press } = usePage();
		// Kinds whose plugin had no web facet brought no texts to the page: Who may showed `tickRead` (video2).
		const kinds = await until(
			(await owner.get(ThingKindsView, {}, context)).kinds,
			(found) => Object.keys(found).length > 0,
			context,
		);
		const keys = new Set(Object.values(kinds).flatMap((kind) => kind.ticks.map((tick) => tick.label.key)));
		const shown = () =>
			browser.evaluate<string[]>(
				`[...document.querySelectorAll("[data-who-may] th, [data-make-popup]"), document.querySelector("main")].map((e) => e.textContent.trim())`,
			);
		const inWords = (texts: readonly string[], at: string) => {
			for (const text of texts) {
				assert.ok(!keys.has(text), `${at} shows the message key ${text}`);
				assert.ok(!text.includes("A thing"), `${at} names a kind without its title: ${text}`);
			}
		};
		await browser.size(DESKTOP);
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="what"]');
		await browser.wait(`document.querySelectorAll("[data-here-thing]").length > 0`);
		const things = await browser.evaluate<string[]>(
			`[...document.querySelectorAll("[data-here-thing]")].map((e) => e.dataset.hereThing)`,
		);
		for (const thing of [...things, session]) {
			const at = thing === session ? `/w/${session}/settings` : `/w/${nycode}/t/${thing}/settings`;
			await browser.open(`${origin}${at}`);
			if (thing === session) await press('[data-settings-tab="may"]');
			await browser.wait(`document.querySelector("[data-who-may] th")`);
			inWords(await shown(), at);
		}
		// Every registered kind by its title: the Make column's popup lists them all.
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="may"]');
		await press('[data-make="everyone"]');
		await browser.settled("[data-make-popup]");
		inWords(await shown(), "the Make popup");
		await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	});

	it("removes a session from Nycode in its Settings view, also when it was addressed as a thing of Nycode", async () => {
		const { browser, origin, nycode, owner, press } = usePage();
		const made = await (await owner.get(Workspace, { workspace: nycode }, context)).make!(
			{ kind: "sessions.session", name: "To remove", input: {} },
			context,
		);
		// A session is a workspace placed in Nycode, not a thing linked there: its thing address goes to its own (video2).
		// The chosen view goes along (Astra, follow-up): Back from its Settings shows that view.
		await browser.open(`${origin}/w/${nycode}/t/${made}?view=transcript.session`);
		await browser.wait(`location.pathname === "/w/${made}" && location.search === "?view=transcript.session"`);
		await browser.open(`${origin}/w/${nycode}/t/${made}/settings?view=transcript.session`);
		await browser.wait(
			`location.pathname === "/w/${made}/settings" && location.search === "?view=transcript.session"`,
		);
		await press("[data-unlink]");
		await press("[data-unlink-confirm]");
		await browser.wait(`location.pathname === "/w/${nycode}"`);
		await browser.wait(`document.querySelector('[data-nav-workspace="${made}"]') === null`);
	});

	it("shows a person with Read only the session's transcript, with no way to send", async () => {
		const fixture = usePage();
		let { t, browser, origin, nycode, ownerId, session, ada, invite, shots } = fixture;
		// Ada is invited, put into Nycode, and her Send on the session withheld: she keeps everyone's Read.
		const invited = await invite("Ada");
		ada = invited.person;
		fixture.ada = ada;
		const { cookie } = invited;
		await t.host.root(async (ctx) => {
			const store = await ctx.get(ThingsStore, {});
			const party = { kind: "person", person: ada } as const;
			const source = { kind: "person", person: ownerId } as const;
			await store.putParty({ workspace: nycode, party, source }, ctx);
			await store.setGrants(
				{ source, grants: [{ workspace: session, thing: session, party, tick: "send", gives: false }] },
				ctx,
			);
		}, context);
		await browser.signOut();
		await browser.signIn(origin, cookie);
		await browser.open(`${origin}/`);
		await browser.wait(`document.querySelector("[data-person-menu]")?.textContent.includes("Ada")`);
		await browser.open(`${origin}/w/${session}`);
		await browser.wait(`document.querySelector('[data-session-view="${session}"] [data-transcript="reader"]')`);
		await browser.wait(
			`[...document.querySelectorAll('[data-entry="assistant"]')].some((e) => e.textContent.includes("Hello from the faux model."))`,
		);
		assert.equal(await browser.evaluate(`document.querySelector("[data-composer]")`), null);
		await shots("18-reader-desktop");
		await browser.signOut();
		await browser.signIn(origin, await t.cookie(context));
	});

	it("writes who may's access choice and Make column, and shows another page's write without a reload", async () => {
		const { browser, origin, nycode, owner, sketch, ada, press, look } = usePage();
		await browser.size(DESKTOP);
		await browser.open(`${origin}/w/${nycode}/t/${sketch}/settings`);
		const row = `person/${ada}`;
		const access = `document.querySelector('[data-access="${row}"]')?.textContent.trim()`;
		await browser.wait(`${access} === "(Can open)"`);
		// "Can open" and "No access" each write `@open` (test 6b); resetting deletes the row.
		for (const [choice, label] of [
			["open", "Can open"],
			["none", "No access"],
		] as const) {
			await press(`[data-access="${row}"]`);
			await browser.settled(`[data-access-choice="${choice}"]`);
			await press(`[data-access-choice="${choice}"]`);
			await browser.wait(`${access} === "${label}"`);
			await press(`[data-access="${row}"]`);
			await browser.settled('[data-access-choice="reset"]');
			await press('[data-access-choice="reset"]');
			await browser.wait(`${access} === "(Can open)"`);
		}
		// A write from another page (the owner's client) shows here at once (test 6).
		const workspace = await owner.get(Workspace, { workspace: nycode }, context);
		const party = { kind: "person", person: ada } as const;
		await workspace.setTick!({ thing: sketch, party, tick: "draw", gives: false }, context);
		await eventually(
			() => look(row, "draw"),
			(found) => found === "withheld",
		);
		await workspace.setTick!({ thing: sketch, party, tick: "draw" }, context);
		await eventually(
			() => look(row, "draw"),
			(found) => found === "inherited",
		);
		// The Make column (test 6c): "All kinds" writes `@make:*`; two kinds write two rows, named in the summary.
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="may"]');
		const summary = `document.querySelector('[data-make="${row}"]')?.textContent.trim()`;
		await browser.wait(`${summary} === "nothing"`);
		await press(`[data-make="${row}"]`);
		await browser.settled("[data-make-popup]");
		const toggle = async (tick: string, to: string) => {
			await press(`[data-make-popup] [data-tick="${tick}"] [role="checkbox"]`);
			await browser.wait(
				`document.querySelector('[data-make-popup] [data-tick="${tick}"]')?.dataset.look === "${to}"`,
			);
		};
		await toggle("@make:*", "given");
		await browser.wait(`${summary} === "all kinds"`);
		await toggle("@make:*", "empty");
		await toggle("@make:canvas.board", "given");
		await toggle("@make:page-kinds.note", "given");
		await browser.wait(`${summary} === "Canvas, Note"`);
		await toggle("@make:canvas.board", "empty");
		await toggle("@make:page-kinds.note", "empty");
		await browser.wait(`${summary} === "nothing"`);
		await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	});

	it("on a phone, draws who may as one card per party, and a tick there writes its row", async () => {
		const { browser, origin, nycode, sketch, press, shots, look } = usePage();
		await browser.size(PHONE);
		await browser.open(`${origin}/w/${nycode}/t/${sketch}/settings`);
		await browser.wait(
			`document.querySelector('[data-who-may-row="everyone"] [data-tick="draw"]')?.offsetParent != null`,
		);
		// One form is rendered, not both: no table on a phone (Fable S6).
		assert.equal(await browser.evaluate(`document.querySelector("[data-who-may] table") === null`), true);
		assert.equal(await look("everyone", "draw"), "given");
		await press('[data-who-may-row="everyone"] [data-tick="draw"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "draw"),
			(found) => found === "empty",
		);
		await shots("21-who-may-phone");
		await press('[data-who-may-row="everyone"] [data-tick="draw"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "draw"),
			(found) => found === "given",
		);
		await browser.size(DESKTOP);
		await browser.wait(`document.querySelector("[data-who-may] table [data-who-may-row]")`);
		assert.equal(
			await browser.evaluate(`document.querySelector("[data-who-may] li[data-who-may-row]") === null`),
			true,
		);
	});

	it("switches the defaults for things and people from above in a workspace's Settings view", async () => {
		const { browser, origin, sketch, family, ada, press } = usePage();
		await browser.open(`${origin}/w/${family}/settings`);
		await press('[data-settings-tab="what"]');
		const things = `document.querySelector('[data-shows-from-above="things"]')?.getAttribute("aria-checked")`;
		await browser.wait(`${things} === "true"`);
		// Off: Sketch, which has no switch of its own here, is hidden too; Plans was already.
		await press('[data-shows-from-above="things"]');
		await browser.wait(`document.querySelector('[data-here-thing="${sketch}"]')?.dataset.hidden === "true"`);
		await press('[data-shows-from-above="things"]');
		await browser.wait(`document.querySelector('[data-here-thing="${sketch}"]')?.dataset.hidden === "false"`);
		await browser.wait(`document.querySelector("[data-nav-hidden]")?.textContent === "1 hidden"`);
		await press('[data-settings-tab="who"]');
		// Ada, put into Nycode, is from above here (the owner made Family, so is put in here).
		const adaHidden = `document.querySelector('[data-here-party="person/${ada}"]')?.dataset.hidden`;
		await browser.wait(`${adaHidden} === "false"`);
		await press('[data-shows-from-above="people"]');
		await browser.wait(`${adaHidden} === "true"`);
		await press('[data-shows-from-above="people"]');
		await browser.wait(`${adaHidden} === "false"`);
	});

	it("offers a person without Link here nothing to link, only what they may make (test 7)", async () => {
		const { t, browser, origin, nycode, ownerId, sketch, family, invite, press } = usePage();
		// The owner may link Nycode's Sketch into Family.
		await browser.open(`${origin}/w/${family}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.wait(`document.querySelector('[data-add-offer="link:${sketch}"]')`);
		await press('[data-add-thing-dialog] button[aria-label="Close"]');
		// Bea has Link in Nycode (so Nycode's things are linkable for her) and Make in Family, where her Link is withheld.
		const { person: bea, cookie } = await invite("Bea");
		await t.host.root(async (ctx) => {
			const store = await ctx.get(ThingsStore, {});
			const party = { kind: "person", person: bea } as const;
			const source = { kind: "person", person: ownerId } as const;
			await store.putParty({ workspace: nycode, party, source }, ctx);
			await store.setGrants(
				{
					source,
					grants: [
						{ workspace: nycode, thing: nycode, party, tick: "link", gives: true },
						{ workspace: family, thing: family, party, tick: "link", gives: false },
						{ workspace: family, thing: family, party, tick: "@make:*", gives: true },
					],
				},
				ctx,
			);
		}, context);
		await browser.signOut();
		await browser.signIn(origin, cookie);
		await browser.open(`${origin}/`);
		await browser.wait(`document.querySelector("[data-person-menu]")?.textContent.includes("Bea")`);
		await browser.open(`${origin}/w/${family}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.wait(`document.querySelector('[data-add-offer="make:canvas.board"]')`);
		assert.equal(await browser.evaluate(`document.querySelector('[data-add-offer^="link:"]') === null`), true);
		await browser.signOut();
		await browser.signIn(origin, await t.cookie(context));
	});

	it("shows a person present only below no name or id of the workspaces above (test 5a)", async () => {
		const { t, browser, origin, nycode, ownerId, owner, sketch, family, invite, press } = usePage();
		// Max is present only in Stuff, in Family: Stuff is his root, what reaches it from Family or Nycode is "from above".
		const stuff = await (await owner.get(Workspace, { workspace: family }, context)).make!(
			{ kind: "things.workspace", name: "Stuff" },
			context,
		);
		const { person: max, cookie } = await invite("Max");
		await t.host.root(async (ctx) => {
			const store = await ctx.get(ThingsStore, {});
			const source = { kind: "person", person: ownerId } as const;
			await store.putParty({ workspace: stuff, party: { kind: "person", person: max }, source }, ctx);
		}, context);
		await browser.signOut();
		await browser.signIn(origin, cookie);
		await browser.open(`${origin}/`);
		await browser.wait(`document.querySelector("[data-person-menu]")?.textContent.includes("Max")`);
		await browser.open(`${origin}/`);
		await browser.wait(`location.pathname === "/w/${stuff}"`);
		await browser.wait(`document.querySelector('[data-nav-thing="${sketch}"]')?.textContent.includes("from above")`);
		await press('[data-settings-tab="what"]');
		await browser.wait(`document.querySelector('[data-here-thing="${sketch}"]')?.textContent.includes("from above")`);
		const page = await browser.evaluate<string>("document.body.innerHTML");
		for (const banned of ["Family", family, nycode]) assert.ok(!page.includes(banned), `the page names ${banned}`);
		await browser.signOut();
		await browser.signIn(origin, await t.cookie(context));
	});

	it("opens links from the invite dialog: a new member and a new guest are signed in, a signed-in person is put in", async () => {
		const { browser, origin, family, press } = usePage();
		/** A link into Family made in its invite dialog, `as` a member or a guest, for `name`. */
		const link = async (as: "member" | "guest", name: string) => {
			await browser.open(`${origin}/w/${family}/settings`);
			await press("[data-invite-open]");
			await browser.settled("[data-invite-dialog]");
			await press(`[data-invite-as="${as}"]`);
			await browser.type("[data-invite-name]", name);
			await press("[data-invite-create]");
			await browser.wait(`document.querySelector("[data-invite-url]")?.value.length > 0`);
			return browser.evaluate<string>(`document.querySelector("[data-invite-url]").value`);
		};
		const ownerCookie = await browser.cookie(origin);
		let gusCookie = "";
		for (const [as, name] of [
			["member", "Mia"],
			["guest", "Gus"],
		] as const) {
			const url = await link(as, name);
			await browser.signOut();
			await browser.open(url);
			await browser.wait(`document.querySelector("[data-person-menu]")?.textContent.includes("${name}")`);
			await browser.wait(`location.pathname.startsWith("/w/${family}")`);
			gusCookie = await browser.cookie(origin);
			await browser.signOut();
			await browser.signIn(origin, ownerCookie);
		}
		// Gus, signed in as the guest he is, opens a member link: he keeps his sign-in (no new person "Gus again") and is
		// put into Family as himself.
		const url = await link("member", "Gus again");
		await browser.signOut();
		await browser.signIn(origin, gusCookie);
		await browser.open(url);
		await browser.wait(
			`document.querySelector("[data-person-menu]")?.textContent.includes("Gus") && !document.querySelector("[data-person-menu]").textContent.includes("again")`,
		);
		await browser.signOut();
		await browser.signIn(origin, ownerCookie);
		await browser.open(`${origin}/w/${family}/settings`);
		await press('[data-settings-tab="who"]');
		await browser.wait(
			`[...document.querySelectorAll('[data-here-party^="person/"]')].some((e) => e.textContent.includes("Gus"))`,
		);
	});
}
