// P11d-g of p2-tui-port.md in the TUI: the owner-only panels — notices, /logs, worker retry and dev reload, /envs
// with host-key trust, /ports, /devices, /share — and that guests never acquire the owner objects behind them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { poll } from "../../../helpers.ts";
import {
	type Calls,
	CTRL_D,
	CTRL_K,
	CTRL_P,
	CTRL_T,
	DOWN,
	ENTER,
	ESC,
	OWNER_FACETS,
	ownerStubs,
	setup,
	TAB,
	typed,
} from "./fixture.ts";

test("owner diagnostics: notices once, /notices dismisses, /logs follows sources, worker retry, dev reload", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { screen, send, runtime, server } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS });
	const grants: [string, unknown][] = [];
	runtime.onGrant = async (action, payload) => {
		grants.push([action, payload]);
		return { ok: true, value: { message: "Reloaded chat, status" } };
	};
	// Pending notices are summarized once; the failed worker is reported with its retry command.
	await poll(() => runtime.notices.some((notice) => notice.text === "1 owner notice · /notices"));
	await poll(() =>
		runtime.notices.some((notice) => notice.text.includes("Session worker failed: worker exited with code 1")),
	);
	// A new notice shows as it arrives, exactly once.
	await server.root((root) => {
		owner.cells.notices?.replace(root, [
			...(owner.cells.notices.value ?? []),
			{ id: 2, time: 2, source: "session:s", message: "disk full" },
		]);
	});
	await poll(() => runtime.notices.some((notice) => notice.text === "Worker s: disk full"));
	assert.equal(runtime.notices.filter((notice) => notice.text === "Worker s: disk full").length, 1);
	runtime.ctx.commands.run("p2.notices");
	await poll(async () => (await screen()).includes("Owner notices (2)"));
	send(CTRL_D);
	await poll(() => (calls.dismiss?.length ?? 0) === 1);
	assert.deepEqual(calls.dismiss, [1]);
	await poll(async () => (await screen()).includes("Owner notices (1)"));
	send(ESC);
	// Logs: the viewed session's worker first, newest line selected; Tab moves to the next source.
	runtime.ctx.commands.run("p2.logs");
	await poll(async () => (await screen()).includes("Logs · Worker s (2 lines)"));
	assert.match(await screen(), /→ last line of session:s/);
	send(TAB);
	await poll(async () => (await screen()).includes("Logs · Server (2 lines)"));
	assert.deepEqual(calls.logs, ["session:s", "server"]);
	send(ESC);
	runtime.ctx.commands.run("p2.worker.retry");
	await poll(() => (calls.retry?.length ?? 0) === 1);
	assert.deepEqual(calls.retry, ["s"]);
	runtime.ctx.commands.run("p2.dev.reload");
	await poll(() => grants.length === 1);
	assert.deepEqual(grants[0], ["devCommand", { action: "reload" }]);
	await poll(() => runtime.notices.some((notice) => notice.text === "Reloaded chat, status"));
	runtime.ctx.commands.run("p2.dev.restart");
	await poll(() => grants.length === 2);
	assert.deepEqual(grants[1], ["devCommand", { action: "restart" }]);
});

test("guests never acquire owner objects and cannot open owner panels", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { runtime } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS, role: "guest" });
	for (const id of [
		"p2.logs",
		"p2.notices",
		"p2.worker.retry",
		"p2.dev.reload",
		"p2.dev.restart",
		"p2.envs",
		"p2.ports",
		"p2.devices",
		"p2.share",
	])
		assert(!runtime.ctx.commands.run(id), `${id} is owner-only`);
	await new Promise((resolve) => setTimeout(resolve, 100));
	assert.equal(calls.noticesAcquired, undefined);
	assert.equal(calls.logs, undefined);
	assert(!runtime.notices.some((notice) => /forbidden|owner-only/.test(notice.text)));
});

test("/envs tests an environment; a host key is trusted only after confirming its fingerprints", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { screen, send, runtime } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS });
	runtime.ctx.commands.run("p2.envs");
	await poll(async () => (await screen()).includes("Environments (2)"));
	// Opening the screen starts the environments' SSH connections (the web picker's warm-up).
	await poll(() => (calls.warm?.length ?? 0) === 1);
	assert.match(await screen(), /This device[\s\S]*box {2}me@box\.example[\s\S]*untested · 2 sessions/);
	send(DOWN); // past "This device"
	send(CTRL_T);
	await poll(() => (calls.test?.length ?? 0) === 1);
	assert.deepEqual(calls.test, ["box"]);
	await poll(async () => (await screen()).includes("Testing box: done"));
	// The unverified key: Ctrl+K reviews it (Enter moves sessions); declining trusts nothing, confirming sends exactly
	// its lines.
	send(DOWN);
	send(CTRL_K);
	await poll(async () => (await screen()).includes("Trust lab's host key?"));
	assert.match(await screen(), /SHA256:abc/);
	send(ESC);
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.equal(calls.acceptHostKey, undefined);
	await poll(async () => (await screen()).includes("Environments (2)"));
	send(CTRL_K);
	await poll(async () => (await screen()).includes("Trust lab's host key?"));
	typed(send, "y");
	await poll(() => (calls.acceptHostKey?.length ?? 0) === 1);
	assert.deepEqual(calls.acceptHostKey?.[0], { name: "lab", lines: ["box ssh-ed25519 AAAA"] });
});

test("/ports shows Radius addresses only; making a forward public needs a confirmation", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { screen, send, runtime } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS });
	runtime.ctx.commands.run("p2.ports");
	await poll(async () => (await screen()).includes("Ports (2)"));
	assert.match(await screen(), /fwd--a{32}--x1\.radius\.example/);
	send(DOWN);
	await poll(async () => (await screen()).includes("no address yet"));
	assert(!(await screen()).includes("evil.example"));
	send(CTRL_P);
	await poll(async () => (await screen()).includes("Make port 9000 public?"));
	send(ESC);
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.equal(calls.setPublic, undefined);
	await poll(async () => (await screen()).includes("Ports (2)"));
	send(CTRL_P);
	await poll(async () => (await screen()).includes("Make port 9000 public?"));
	typed(send, "y");
	await poll(() => (calls.setPublic?.length ?? 0) === 1);
	assert.deepEqual(calls.setPublic?.[0], { id: "f2", public: true });
	send(ESC);
	// `open … public` confirms before anything is added.
	runtime.ctx.commands.run("p2.ports", "open 3000 api public");
	await poll(async () => (await screen()).includes("Make port 3000 public?"));
	typed(send, "y");
	await poll(() => (calls.addPort?.length ?? 0) === 1);
	assert.deepEqual(calls.addPort?.[0], { port: 3000, name: "api", public: true });
});

test("/devices mints a token and signs out through the launcher's consent", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { screen, send, runtime } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS });
	const grants: [string, unknown][] = [];
	runtime.onGrant = async (action, payload) => {
		grants.push([action, payload]);
		return { ok: false, error: "denied" };
	};
	runtime.ctx.commands.run("p2.devices");
	await poll(async () => (await screen()).includes("Generate a one-time sign-in token"));
	send(ENTER);
	await poll(async () => (await screen()).includes("one-time-token-123"));
	assert.match(await screen(), /full owner access/);
	send(ESC);
	await poll(async () => (await screen()).includes("Sign out all devices"));
	send(DOWN);
	send(DOWN);
	send(ENTER);
	await poll(() => grants.length === 1);
	assert.deepEqual(grants[0], ["signOut", { all: true }]);
	await poll(() => runtime.notices.some((notice) => notice.text === "Not signed out"));
});

test("/share copies links through the launcher, confirms a remote read/write link, resets links and removes guests", async (t) => {
	const calls: Calls = {};
	const owner = ownerStubs(calls);
	const { screen, send, runtime } = await setup(t, { calls, server: owner.stubs, facets: OWNER_FACETS });
	const grants: [string, unknown][] = [];
	runtime.onGrant = async (action, payload) => {
		grants.push([action, payload]);
		return { ok: true, value: null };
	};
	runtime.ctx.commands.run("p2.share");
	await poll(async () => (await screen()).includes("Share · 1 guest connected"));
	assert.match(await screen(), /Read-only link[\s\S]*Read\/write link[\s\S]*Alice \(unverified name\)/);
	assert.match(await screen(), /change files on the remote\s+environment "box"/);
	// Read-only: created on first use, then copied through the launcher's consent screen.
	send(ENTER);
	await poll(() => grants.length === 1);
	assert.deepEqual(calls.link, [{ mode: "view" }]);
	assert.deepEqual(grants[0], ["copy", { text: "https://share.test/join/tok-view-1", label: "Read-only share link" }]);
	await poll(() => runtime.notices.some((notice) => notice.text === "Read-only link copied"));
	// Read/write on a remote environment: confirmed before the link exists; declining creates nothing.
	send(DOWN);
	send(ENTER);
	await poll(async () => (await screen()).includes("Create a read/write link?"));
	send(ESC);
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.equal(calls.link?.length, 1);
	await poll(async () => (await screen()).includes("Share · 1 guest"));
	send(ENTER);
	await poll(async () => (await screen()).includes("Create a read/write link?"));
	typed(send, "y");
	await poll(() => grants.length === 2);
	assert.deepEqual(calls.link?.[1], { mode: "full", remoteConfirmed: true });
	assert.deepEqual(grants[1], [
		"copy",
		{ text: "https://share.test/join/tok-full-2", label: "Read/write share link" },
	]);
	// Reset the read-only link; remove the guest. Both confirmed.
	send("\x1b[A");
	send("\x12"); // Ctrl+R
	await poll(async () => (await screen()).includes("New read-only link?"));
	typed(send, "y");
	await poll(() => calls.link?.length === 3);
	assert.deepEqual(calls.link?.[2], { mode: "view", reset: true });
	send(DOWN);
	send(DOWN);
	send(CTRL_D);
	await poll(async () => (await screen()).includes("Remove Alice?"));
	typed(send, "y");
	await poll(() => (calls.removeGuest?.length ?? 0) === 1);
	assert.deepEqual(calls.removeGuest, [{ guestId: "g1" }]);
	// A declined copy says nothing; a failed one points at the launcher's own message.
	runtime.onGrant = async () => ({ ok: false, error: "failed" });
	send("\x1b[A");
	send("\x1b[A");
	send(ENTER);
	await poll(() => runtime.notices.some((notice) => notice.text.includes("launcher could not")));
});
