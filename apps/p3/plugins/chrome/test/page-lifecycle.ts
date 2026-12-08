import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@nycode/p3/v1";
import { eventually, within } from "../../../test/until.ts";
import { MACHINE_KIND } from "../../environments/contract.ts";
import { ThingsStore } from "../../things/contract.server.ts";
import { Workspace } from "../../things/workspace/workspace.ts";
import { DESKTOP, PHONE } from "./browser.ts";
import type { UsePage } from "./page-navigation.ts";

/** View state, the add dialog, session locations and live applies. */
export function registerLifecycleTests(usePage: UsePage): void {
	it("keeps the chosen view (?view=) through the gear and Back", async () => {
		const { t, browser, origin, nycode, sketch, press } = usePage();
		const file = join(t.userRoot, "print.web.tsx");
		await writeFile(
			file,
			[
				'import { defineFacet } from "@nycode/p3/v1";',
				'import { Views } from "@nycode/p3/v1/web";',
				'function Print() { return <p data-print="">print</p>; }',
				"export default defineFacet((_host, self) =>",
				'	self.contribute(Views, [{ view: "print.board", title: { namespace: "print", key: "board", params: [] }, area: "main", for: { kind: "thing", thingKind: "canvas.board" }, View: Print }]),',
				");",
			].join("\n"),
		);
		await until(t.plugins, (state) => state.set, within("the new plugin seen", context));
		await t.apply(context);
		await browser.size(PHONE);
		await browser.open(`${origin}/w/${nycode}/t/${sketch}?view=print.board`);
		await browser.wait(`document.querySelector("[data-print]")`);
		await press("[data-gear]");
		await browser.wait(`location.pathname.endsWith("/settings") && location.search === "?view=print.board"`);
		await press("[data-back]");
		await browser.wait(`document.querySelector("[data-print]") && location.search === "?view=print.board"`);
		await browser.size(DESKTOP);
		await rm(file);
		await until(t.plugins, (state) => state.dirty.length > 0, within("the removal seen", context));
		await t.apply(context);
	});

	it("brings a session's pane back when its thing is shown again, and keeps ?view= through pane focus", async () => {
		const { browser, origin, nycode, owner, session, press } = usePage();
		// A board made in Nycode comes down into the session, as a pane; hidden there, its pane goes.
		const workspace = await owner.get(Workspace, { workspace: session }, context);
		await browser.open(`${origin}/w/${session}?view=transcript.session`);
		await browser.wait(`document.querySelector('[data-session-view="${session}"]')`);
		const board = await (await owner.get(Workspace, { workspace: nycode }, context)).make!(
			{ kind: "canvas.board", name: "Pane board" },
			context,
		);
		await press(`[data-pane-tab="${board}"] [role="tab"]`);
		await browser.wait(
			`location.pathname === "/w/${session}/${board}" && location.search === "?view=transcript.session"`,
		);
		await workspace.hide!({ thing: board, shown: false }, context);
		await browser.wait(`document.querySelector('[data-pane-tab="${board}"]') === null`);
		await workspace.hide!({ thing: board, shown: true }, context);
		await browser.wait(`document.querySelector('[data-pane-tab="${board}"]')`);
	});

	it("keeps the add dialog's draft through an apply (the folder and the removals written as chosen), and drops it on close", async () => {
		const { t, builtIn, browser, origin, nycode, press, look } = usePage();
		await browser.size(DESKTOP);
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.settled("[data-add-thing-dialog]");
		await press('[data-add-offer="make:sessions.session"]');
		await browser.type("[data-add-name]", "Alpha");
		await browser.type('[data-field="folder"]', "/custom/folder");
		await press('[data-add-default="everyone/send"]');
		const draft = () =>
			browser.evaluate<string>(
				`JSON.stringify([document.querySelector("[data-add-name]").value, document.querySelector('[data-field="folder"]').value, document.querySelector('[data-add-default="everyone/send"]').getAttribute("aria-checked")])`,
			);
		const before = await draft();
		assert.equal(before, JSON.stringify(["Alpha", "/custom/folder", "false"]));
		// Astra, review round 2: an apply of the things plugin remounted the dialog and lost the folder and the removal.
		const file = join(builtIn, "things/add-thing.tsx");
		await writeFile(
			file,
			(await readFile(file, "utf8")).replace(
				'data-add-confirm-button=""',
				'data-add-confirm-button="" data-draft-apply=""',
			),
		);
		await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
		await t.apply(context);
		await browser.wait(
			`document.querySelector("[data-draft-apply]") && document.querySelector("[data-new-session]")`,
		);
		assert.equal(await draft(), before);
		await press("[data-add-confirm-button]");
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
		const entry = `[...document.querySelectorAll("[data-nav-workspace]")].find((e) => e.textContent === "Alpha")`;
		await browser.wait(`${entry} !== undefined`);
		const alpha = await browser.evaluate<string>(`${entry}.dataset.navWorkspace`);
		await browser.open(`${origin}/w/${alpha}/settings`);
		await press('[data-settings-tab="may"]');
		await eventually(
			() => look("everyone", "read"),
			(found) => found === "given",
		);
		assert.equal(await look("everyone", "send"), "empty");
		// Closed, the draft is gone: the next dialog starts with no name.
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await press('[data-add-offer="make:things.workspace"]');
		await browser.type("[data-add-name]", "Cancelled");
		await press('[data-add-thing-dialog] button[aria-label="Close"]');
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
		await press("[data-add-thing]");
		await press('[data-add-offer="make:canvas.board"]');
		assert.equal(await browser.evaluate(`document.querySelector("[data-add-name]").value`), "");
		await press('[data-add-thing-dialog] button[aria-label="Close"]');
	});

	// Mario's direction (ERNDL-704): a default location in the session defaults pre-fills the new-session step.
	// Astra, push 5, (a): untouched, the step followed a change of the defaults only until a live apply.
	it("pre-fills the new-session step's folder from the nearest session defaults and follows them while untouched, also through an apply", async () => {
		const { browser, origin, nycode, press, nycodeDefaults, folderShows, applyAddDialog } = usePage();
		const { before, machine, configure } = await nycodeDefaults();
		await configure({ machine, folder: "/srv/prefilled" });
		try {
			await browser.open(`${origin}/w/${nycode}/settings`);
			await press('[data-settings-tab="what"]');
			await press("[data-add-thing]");
			await press('[data-add-offer="make:sessions.session"]');
			await folderShows("/srv/prefilled");
			await configure({ machine, folder: "/srv/changed" });
			await folderShows("/srv/changed");
			await applyAddDialog("data-follows-apply");
			await configure({ machine, folder: "/srv/after-apply" });
			await folderShows("/srv/after-apply");
			await press('[data-add-thing-dialog] button[aria-label="Close"]');
		} finally {
			await configure(before.location);
		}
	});

	// Astra, push 5, (b): an emptied folder came back as the defaults' after a live apply, and Add made the session there.
	it("keeps an emptied folder (the session's own) through a change of the defaults and an apply, and makes the session there", async () => {
		const {
			browser,
			origin,
			nycode,
			press,
			idles,
			nycodeDefaults,
			folderShown,
			folderShows,
			setFolder,
			madeId,
			rowOf,
			applyAddDialog,
		} = usePage();
		const { before, machine, configure } = await nycodeDefaults();
		await configure({ machine, folder: "/srv/prefilled" });
		try {
			await browser.open(`${origin}/w/${nycode}/settings`);
			await press('[data-settings-tab="what"]');
			await press("[data-add-thing]");
			await press('[data-add-offer="make:sessions.session"]');
			await browser.type("[data-add-name]", "Own folder");
			await folderShows("/srv/prefilled");
			await setFolder("");
			await folderShows("");
			await configure({ machine, folder: "/srv/changed" });
			await idles();
			assert.equal(await folderShown(), "", "emptied, before an apply");
			await applyAddDialog("data-own-apply");
			await configure({ machine, folder: "/srv/after-apply" });
			await idles();
			assert.equal(await folderShown(), "", "emptied, after an apply");
			await press("[data-add-confirm-button]");
			await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
			const made = await madeId("Own folder");
			const row = await rowOf(made);
			// The session's own folder (`<work root>/…/<id>`) on this device, not a defaults' folder.
			assert.equal(row?.location?.machine, machine);
			assert.ok(row?.location?.folder.endsWith(`/${made}`), row?.location?.folder);
		} finally {
			await configure(before.location);
		}
	});

	// Astra, push 5, round 2: the folder edited alone left the machine following the defaults: Add made B:/my/project.
	it("pins the machine shown once the folder is edited, through a change of the defaults' machine", async () => {
		const {
			t,
			browser,
			origin,
			nycode,
			press,
			idles,
			nycodeDefaults,
			folderShown,
			folderShows,
			setFolder,
			madeId,
			rowOf,
		} = usePage();
		const { before, machine, configure } = await nycodeDefaults();
		const box = await t.host.root(
			async (ctx) =>
				(await ctx.get(ThingsStore, {})).create(
					{
						kind: MACHINE_KIND,
						name: "Other box",
						workspace: nycode,
						by: { kind: "plugin", plugin: "test" },
						input: { type: "local", settings: {} },
					},
					ctx,
				),
			context,
		);
		await configure({ machine, folder: "/first" });
		try {
			await browser.open(`${origin}/w/${nycode}/settings`);
			await press('[data-settings-tab="what"]');
			await press("[data-add-thing]");
			await press('[data-add-offer="make:sessions.session"]');
			await browser.type("[data-add-name]", "Chosen project");
			await folderShows("/first");
			await setFolder("/my/project");
			await folderShows("/my/project");
			await configure({ machine: box, folder: "/second" });
			await idles();
			assert.equal(await folderShown(), "/my/project");
			await press("[data-add-confirm-button]");
			await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
			const row = await rowOf(await madeId("Chosen project"));
			assert.deepEqual(row?.location, { machine, folder: "/my/project" });
		} finally {
			await configure(before.location);
			await t.host.root(
				async (ctx) => (await ctx.get(ThingsStore, {})).unlink({ workspace: nycode, thing: box }, ctx),
				context,
			);
		}
	});

	it("makes one thing for two activations of Add before the page renders again", async () => {
		const { browser, origin, nycode, press, idles } = usePage();
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await press('[data-add-offer="make:things.workspace"]');
		await browser.type("[data-add-name]", "Made once");
		await browser.evaluate(
			`(() => { const add = document.querySelector("[data-add-confirm-button]"); add.click(); add.click(); })()`,
		);
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
		const count = `[...document.querySelectorAll("[data-nav-workspace]")].filter((e) => e.textContent === "Made once").length`;
		await browser.wait(`${count} > 0`);
		// A second make would land within the idle second.
		await idles();
		assert.equal(await browser.evaluate(count), 1);
	});

	it("disables Add, saying why, when Make of the chosen kind is withdrawn while the dialog is open", async () => {
		const { t, browser, origin, nycode, ownerId, owner, invite, press } = usePage();
		const workspace = await owner.get(Workspace, { workspace: nycode }, context);
		const { person, cookie } = await invite("Maker");
		const party = { kind: "person", person } as const;
		// The Workspace's putParty takes only whom its picker offers: an invited person is put in by the store.
		await t.host.root(async (ctx) => {
			const store = await ctx.get(ThingsStore, {});
			await store.putParty({ workspace: nycode, party, source: { kind: "person", person: ownerId } }, ctx);
		}, context);
		for (const kind of ["canvas.board", "things.workspace"]) {
			await workspace.setTick!({ thing: nycode, party, tick: `@make:${kind}`, gives: true }, context);
		}
		await browser.signOut();
		await browser.signIn(origin, cookie);
		await browser.open(`${origin}/`);
		await browser.wait(`document.querySelector("[data-person-menu]")?.textContent.includes("Maker")`);
		await browser.open(`${origin}/w/${nycode}/settings`);
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await press('[data-add-offer="make:canvas.board"]');
		await browser.type("[data-add-name]", "Chosen before");
		await browser.wait(`document.querySelector("[data-add-confirm-button]")?.disabled === false`);
		await workspace.setTick!({ thing: nycode, party, tick: "@make:canvas.board" }, context);
		await browser.wait(
			`document.querySelector("[data-add-not-allowed]") && document.querySelector("[data-add-confirm-button]").disabled`,
		);
		await browser.signOut();
		await browser.signIn(origin, await t.cookie(context));
	});

	it("writes a default unticked and ticked again in the add dialog (no removal)", async () => {
		const { browser, origin, nycode, look, add } = usePage();
		await browser.open(`${origin}/w/${nycode}/settings`);
		await add("make:page-kinds.note", "Ticked again", ["agents/write", "agents/write"]);
		const entry = `[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === "Ticked again")`;
		await browser.wait(`${entry} !== undefined`);
		await browser.open(
			`${origin}/w/${nycode}/t/${await browser.evaluate<string>(`${entry}.dataset.navThing`)}/settings`,
		);
		await eventually(
			() => look("agents", "write"),
			(found) => found === "given",
		);
	});

	it("on a phone, reaches a plain workspace's Settings from the navigator, and goes back from a session and /me", async () => {
		const { browser, origin, nycode, session, press, shots } = usePage();
		await browser.size(PHONE);
		await browser.open(`${origin}/w/${nycode}`);
		await browser.wait(`document.querySelector("[data-navigator]")?.offsetParent !== null`);
		const length = await browser.evaluate<number>("history.length");
		// Tapping the open workspace brings its Settings view forward, at the same address.
		await press(`[data-nav-workspace="${nycode}"]`);
		await browser.wait(`document.querySelector('[data-settings="${nycode}"]')?.offsetParent !== null`);
		assert.equal(await browser.evaluate("history.length"), length, "a duplicate address was pushed");
		await browser.wait(`document.querySelector("[data-gear]") === null`);
		await shots("19-nycode-settings-phone");
		await press("[data-back]");
		await browser.wait(`document.querySelector("[data-navigator]")?.offsetParent !== null`);
		// A session (a workspace with its own view): Back shows its navigator.
		await browser.open(`${origin}/w/${session}`);
		await browser.wait(`document.querySelector('[data-session-view="${session}"]')?.offsetParent !== null`);
		await press("[data-back]");
		await browser.wait(`document.querySelector("[data-navigator]")?.offsetParent !== null`);
		assert.equal(await browser.evaluate("location.pathname"), `/w/${session}`);
		await press(`[data-nav-workspace="${session}"]`);
		await browser.wait(`document.querySelector('[data-session-view="${session}"]')?.offsetParent !== null`);
		// `/me` has a way back too.
		await browser.open(`${origin}/me`);
		await browser.wait(`document.querySelector("[data-me]")?.offsetParent !== null`);
		await press("[data-back]");
		await browser.wait(`location.pathname.startsWith("/w/")`);
		await browser.size(DESKTOP);
	});

	it("opens a workspace made without a name, named by its kind", async () => {
		const { browser, origin, nycode, add } = usePage();
		await browser.open(`${origin}/w/${nycode}/settings`);
		await browser.wait(`document.querySelector('[data-settings="${nycode}"]')`);
		await add("make:things.workspace", "");
		const entry = `[...document.querySelectorAll('[data-nav-group="sessions"] [data-nav-workspace]')].find((e) => e.textContent === "Workspace")`;
		await browser.wait(`${entry} !== undefined`);
		const id = await browser.evaluate<string>(`${entry}.dataset.navWorkspace`);
		await browser.open(`${origin}/w/${id}`);
		await browser.wait(
			`document.querySelector('[data-settings="${id}"] [data-settings-title]')?.textContent === "Workspace"`,
		);
	});

	it("keeps the open page, an unsent draft and the open Settings tab through an apply of chrome, things and transcript", async () => {
		const { t, builtIn, browser, origin, nycode, session, press } = usePage();
		const edit = async (path: string, from: string, to: string) => {
			const file = join(builtIn, ...path.split("/"));
			await writeFile(file, (await readFile(file, "utf8")).replace(from, to));
		};
		const apply = async () => {
			await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
			await t.apply(context);
		};
		// An unsent draft in a session survives the transcript's and the chrome's apply (review round 1, must 4).
		await browser.open(`${origin}/w/${session}`);
		await browser.wait(`document.querySelector('[data-transcript="writer"]')`);
		await browser.evaluate("window.p3Marker = 1");
		await browser.type("[data-message]", "important draft");
		const at = await browser.evaluate<string>("location.pathname + location.search");
		await edit("transcript/messages.ts", 'send: "Send",', 'send: "Send!",');
		await edit("chrome/messages.ts", 'settings: "Settings",', 'settings: "Settings!",');
		await apply();
		await browser.wait(`document.querySelector("[data-send]")?.getAttribute("aria-label") === "Send!"`);
		await browser.wait(`document.querySelector("[data-message]")?.textContent === "important draft"`);
		assert.equal(await browser.evaluate("location.pathname + location.search"), at);
		// The Settings view's open tab survives the things plugin's apply.
		await browser.open(`${origin}/w/${nycode}/settings`);
		await browser.evaluate("window.p3Marker = 1");
		await press('[data-settings-tab="what"]');
		await edit("things/page-messages.ts", 'whatIsHere: "What is here?",', 'whatIsHere: "What is here?!",');
		await apply();
		await browser.wait(`document.querySelector('[data-settings-tab="what"]')?.textContent.includes("?!")`);
		await browser.wait(`document.querySelector("[data-what-is-here]") !== null`);
		await browser.wait(`document.querySelector("[data-crumbs]")?.textContent.includes("Settings!")`);
		assert.equal(await browser.evaluate("window.p3Marker"), 1, "the page loaded again");
	});

	it("renders a view that asks for a component the page's base lacks, reporting it once", async () => {
		const { t, browser, origin, nycode, ownerId, MISSING_COMPONENT } = usePage();
		// A plugin built against a newer API than the page's base: a component token the base does not have is
		// `undefined` here (`useComponent` of `undefined` stands for it). It is a person view, opened at /p/.
		await writeFile(
			join(t.userRoot, "skew.web.tsx"),
			[
				'import { defineFacet } from "@nycode/p3/v1";',
				'import { type ComponentToken, useComponent, Views } from "@nycode/p3/v1/web";',
				"function Person() {",
				"	const Missing = useComponent(undefined as unknown as ComponentToken<Record<string, never>>);",
				'	return <main><p data-skew="">Still here</p>{Missing === undefined ? <p data-skew-missing="">none</p> : <Missing />}</main>;',
				"}",
				"export default defineFacet((_host, self) =>",
				'	self.contribute(Views, [{ view: "skew.person", title: { namespace: "skew", key: "person", params: [] }, area: "main", for: { kind: "person" }, View: Person }]),',
				");",
			].join("\n"),
		);
		await until(t.plugins, (state) => state.set, within("the new plugin seen", context));
		await t.apply(context);
		const reported = () => browser.console.filter((line) => line.includes(MISSING_COMPONENT)).length;
		const before = reported();
		await browser.open(`${origin}/w/${nycode}/p/${ownerId}`);
		await browser.wait(`document.querySelector("[data-skew]")?.textContent === "Still here"`);
		await browser.wait(`document.querySelector("[data-skew-missing]")`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-view-error]") === null`), true);
		await eventually(reported, (count) => count === before + 1);
	});

	it("tries a view that threw again once an apply brings its fix, at the same address", async () => {
		const { t, browser, origin, nycode, ownerId } = usePage();
		// A person view that throws, then the same plugin fixed (Astra, review round 1).
		const file = join(t.userRoot, "broken.web.tsx");
		const source = (body: string) =>
			[
				'import { defineFacet } from "@nycode/p3/v1";',
				'import { Views } from "@nycode/p3/v1/web";',
				`function Person() { ${body} }`,
				"export default defineFacet((_host, self) =>",
				'	self.contribute(Views, [{ view: "broken.person", title: { namespace: "broken", key: "person", params: [] }, area: "main", for: { kind: "person" }, View: Person }]),',
				");",
			].join("\n");
		await rm(join(t.userRoot, "skew.web.tsx"));
		await writeFile(file, source('throw new Error("broken on purpose");'));
		await until(t.plugins, (state) => state.dirty.length > 0, within("the plugin seen", context));
		await t.apply(context);
		await browser.open(`${origin}/w/${nycode}/p/${ownerId}`);
		await browser.wait(`document.querySelector("[data-view-error]")?.textContent.includes("broken on purpose")`);
		const at = await browser.evaluate<string>("location.pathname");
		await writeFile(file, source('return <p data-fixed="">fixed</p>;'));
		await until(t.plugins, (state) => state.dirty.length > 0, within("the fix seen", context));
		await t.apply(context);
		await browser.wait(`document.querySelector("[data-fixed]") !== null`);
		assert.equal(await browser.evaluate("location.pathname"), at);
		await rm(file);
		await until(t.plugins, (state) => state.dirty.length > 0, within("the removal seen", context));
		await t.apply(context);
	});

	it("leaves nothing reported on the server, and no error in the page but the component the base lacks", async () => {
		const { t, browser, MISSING_COMPONENT } = usePage();
		assert.deepEqual(t.errors, []);
		// A web facet that does not build is left out of the page without a word at the start; only an apply's report
		// names it. Every plugin's page part must be there.
		const { steps } = await t.apply(context);
		const failed = steps.flatMap(({ hosts }) =>
			hosts.flatMap((host) => (host.kind === "reloaded" ? host.report.failed : [])),
		);
		assert.deepEqual(failed, []);
		assert.deepEqual(
			browser.console.filter((line) => !line.includes(MISSING_COMPONENT) && !line.includes("broken on purpose")),
			[],
		);
	});
}
