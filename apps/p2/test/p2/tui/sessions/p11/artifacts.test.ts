// The content panels of p2-tui-port.md in the TUI: /artifacts shows Markdown over the chat when narrow or in the
// side panel (following versions, scrolling when focused, hiding when narrow) and opens a page in the browser;
// /downloads previews, saves and opens the files send_file sent.
import assert from "node:assert/strict";
import { test } from "node:test";
import artifactsTui from "../../../../../plugins/artifacts/tui.ts";
import chatTui from "../../../../../plugins/chat/tui.ts";
import sendFileTui from "../../../../../plugins/send-file/tui.ts";
import statusTui from "../../../../../plugins/status/tui.ts";
import { tuiCoreFacet } from "../../../../../src/tui/core-commands.ts";
import { type Cell, poll } from "../../../helpers.ts";
import {
	artifactStubs,
	type Calls,
	callEntry,
	contentStubs,
	DOWN,
	ENTER,
	ESC,
	F2,
	FILE_ID,
	PAGE_DOWN,
	resultEntry,
	type Summary,
	setup,
	viewOf,
} from "./fixture.ts";

test("artifacts: /artifacts shows Markdown over the chat when narrow, a page as source, and opens a page in the browser", async (t) => {
	const calls: Calls = {};
	const { screen, send, runtime, terminal } = await setup(t, {
		calls,
		server: artifactStubs(
			calls,
			[
				{ id: "notes", kind: "md", title: "Notes", version: 2, updated: 2 },
				{ id: "page", kind: "html", title: "Page", version: 1, updated: 1 },
			],
			(id) => (id === "notes" ? "# Heading\n\nSome **bold** text\x1b]52;c;evil\x07" : "<h1>Page</h1>"),
		),
		facets: [tuiCoreFacet, chatTui, statusTui, artifactsTui],
	});
	const grants: [string, unknown][] = [];
	runtime.onGrant = async (action, payload) => {
		grants.push([action, payload]);
		return { ok: true, value: null };
	};
	runtime.ctx.commands.run("p2.artifacts");
	await poll(async () => (await screen()).includes("Artifacts (2)"));
	assert.match(await screen(), /the browser needs its own sign-in/);
	// Too narrow for the side panel: Enter shows an artifact over the chat.
	terminal.resize(80, 24);
	send(ENTER);
	await poll(async () => (await screen()).includes("Notes · MD · v2") && (await screen()).includes("Heading"));
	const shown = await screen();
	assert(!shown.includes("# Heading"), "Markdown is rendered");
	assert(!shown.includes("**bold**"));
	assert(!shown.includes("52;c;evil"), "control sequences are stripped");
	assert.deepEqual(calls.readArtifact, [{ id: "notes", version: 2 }]);
	send(ESC);
	await poll(async () => (await screen()).includes("Artifacts (2)"));
	send(DOWN);
	send(ENTER);
	await poll(async () => (await screen()).includes("Source only"));
	assert.match(await screen(), /<h1>Page<\/h1>/);
	send(ESC);
	await poll(async () => (await screen()).includes("Artifacts (2)"));
	send("\x02"); // Ctrl+B
	await poll(() => grants.length === 1);
	assert.deepEqual(grants[0], ["openUrl", { kind: "origin", path: "/artifact-frame?session=s&id=page&version=1" }]);
});

test("artifacts: Enter shows one in the side panel, which follows new versions, scrolls when focused and hides when narrow", async (t) => {
	const calls: Calls = {};
	let list: Cell<Summary[]> | undefined;
	const rows = Array.from({ length: 60 }, (_, index) => `row ${index + 1}`).join("\n\n");
	const { screen, send, runtime, terminal } = await setup(t, {
		calls,
		server: artifactStubs(
			calls,
			[{ id: "notes", kind: "md", title: "Notes", version: 2, updated: 2 }],
			(_id, version) => `# ${version === 2 ? "Version two" : "Version three"}\n\n${rows}`,
			(cell) => {
				list = cell;
			},
		),
		facets: [tuiCoreFacet, chatTui, statusTui, artifactsTui],
	});
	runtime.ctx.commands.run("p2.artifacts");
	await poll(async () => (await screen()).includes("Artifacts (1)"));
	send(ENTER);
	await poll(async () => (await screen()).includes("Notes · MD · v2") && (await screen()).includes("Version two"));
	assert.equal(runtime.ctx.panel.current, "artifact:notes");
	assert(runtime.contexts().has("panel"));
	// Beside the chat, behind its bar; the editor keeps the focus.
	assert.match(await screen(), /│ +Version two/);
	assert.equal(runtime.ctx.panel.focused, false);
	assert(runtime.capturesViewportInput === false);

	send(F2);
	assert.equal(runtime.ctx.panel.focused, true);
	assert(runtime.capturesViewportInput);
	assert(runtime.contexts().has("panelFocused"));
	send("x"); // typing stays out of the editor
	send(PAGE_DOWN);
	send(PAGE_DOWN);
	await poll(async () => !(await screen()).includes("Version two"));
	send(ESC);
	assert.equal(runtime.ctx.panel.focused, false);
	assert.equal(runtime.ctx.panel.current, "artifact:notes", "Escape only gives the focus back");

	// A new version replaces the shown one.
	list!.replace(null, [{ id: "notes", kind: "md", title: "Notes", version: 3, updated: 3 }]);
	await poll(async () => (await screen()).includes("Notes · MD · v3"));
	assert.deepEqual(calls.readArtifact, [
		{ id: "notes", version: 2 },
		{ id: "notes", version: 3 },
	]);

	// Too narrow for a split: hidden, and it cannot take the focus.
	terminal.resize(80, 24);
	await poll(async () => !(await screen()).includes("Notes · MD · v3"));
	assert(!runtime.contexts().has("panel"));
	send(F2);
	assert.equal(runtime.ctx.panel.focused, false);
	terminal.resize(100, 24);
	await poll(async () => (await screen()).includes("Notes · MD · v3"));

	runtime.ctx.commands.run("p2.panel.close");
	await poll(async () => !(await screen()).includes("Notes · MD · v3"));
	assert.equal(runtime.ctx.panel.current, undefined);
});

test("sent files: the card, /downloads previews text, saves and opens through the launcher", async (t) => {
	const calls: Calls = {};
	const { screen, send, runtime } = await setup(t, {
		calls,
		worker: contentStubs(calls),
		facets: [tuiCoreFacet, chatTui, statusTui, sendFileTui],
		views: () =>
			viewOf([
				callEntry(1, "f1", "send_file", { path: "out/report.csv" }),
				resultEntry(2, "f1", "send_file", { id: FILE_ID, name: "report.csv", size: 12 }, "Download ready"),
				callEntry(3, "f2", "send_file", { path: "evil" }),
				resultEntry(4, "f2", "send_file", { id: "../../etc", name: "passwd", size: 1 }, "Download ready"),
			]),
	});
	const grants: [string, unknown][] = [];
	runtime.onGrant = async (action, payload) => {
		grants.push([action, payload]);
		return { ok: true, value: action === "download" ? { saved: true } : null };
	};
	await poll(async () => (await screen()).includes("report.csv · 12B · ready to download · /downloads saves"));
	runtime.ctx.commands.run("p2.downloads");
	await poll(async () => (await screen()).includes("Sent files (1)"));
	assert(!(await screen()).includes("passwd"), "only valid snapshot IDs are offered");
	send(ENTER);
	await poll(async () => (await screen()).includes("report.csv · 12B") && (await screen()).includes("1,2"));
	assert.deepEqual(calls.preview, [FILE_ID]);
	send(ESC);
	await poll(async () => (await screen()).includes("Sent files (1)"));
	send("\x13"); // Ctrl+S
	await poll(() => grants.length === 1);
	assert.deepEqual(grants[0], ["download", { kind: "file", session: "s", id: FILE_ID, name: "report.csv" }]);
	send("\x02"); // Ctrl+B
	await poll(() => grants.length === 2);
	assert.deepEqual(grants[1], ["openUrl", { kind: "origin", path: `/download?session=s&id=${FILE_ID}` }]);
});
