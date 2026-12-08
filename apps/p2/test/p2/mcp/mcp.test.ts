// The MCP manager and its views on a bare server host: instances per session and location or shared, leases set per
// worker generation and released by the view's end, processes ending with their instances, edits of mcp.json, the
// generation and incarnation fences, a reload, guests. Placement, projects and environments:
// manager/placement.test.ts; reconnects: mcp-instances.test.ts. The harness: manager/host.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { follow } from "@p2/app/v1";
import { expandHostVariables, parseOwnerConfig } from "../../../plugins/mcp/config/config.ts";
import { MCP_WORKER, Mcp } from "../../../plugins/mcp/contract.ts";
import { expectChord, failureOf, holdWith, settled, TEST, until } from "../helpers.ts";
import { alive, exited, GUEST, isUp, mcpHost, mcpServer, status, stdio, textOf, whoami } from "./manager/host.ts";

test("owner config defaults: stdio per session at the location, shared on the host, HTTP shared", () => {
	const { servers, errors } = parseOwnerConfig(
		JSON.stringify({
			mcpServers: {
				files: { command: "npx", args: ["server"] },
				browser: { command: "npx", shared: true },
				gpu: { command: "/opt/tool", runOn: { env: "gpu" } },
				docs: { url: "https://example.com/mcp" },
				mine: { url: "https://example.com/mcp", shared: false },
				"a-b": { command: "x" },
				a_b: { command: "y" },
			},
		}),
	);
	assert.deepEqual(
		servers.map((server) => [server.name, server.shared, server.kind === "stdio" ? server.runOn : "http"]),
		[
			["files", false, "location"],
			["browser", true, "host"],
			["gpu", false, { env: "gpu" }],
			["docs", true, "http"],
			["mine", false, "http"],
			["a-b", false, "location"],
		],
	);
	assert.deepEqual(errors, ['server "a_b": its tools would be named like those of "a-b"']);
	assert.throws(() => parseOwnerConfig("{"), /Invalid mcp.json syntax/);
	process.env.P2_MCP_TEST_VALUE = "v";
	assert.equal(expandHostVariables(`a \${P2_MCP_TEST_VALUE} $HOME`), "a v $HOME");
	delete process.env.P2_MCP_TEST_VALUE;
	assert.throws(() => expandHostVariables(`\${P2_MCP_TEST_VALUE}`), /P2_MCP_TEST_VALUE is not set/);
});

test("owner config: valid servers load, invalid entries are reported and skipped", async (t) => {
	const host = await mcpHost(t, (paths) => ({
		good: stdio(paths),
		"bad name!": { command: "x" },
		nothing: {},
		cimd: { url: "https://example.com/mcp", oauth: { clientRegistration: "cimd" } },
		runOnHttp: { url: "https://example.com/mcp", runOn: "host" },
		sharedHere: { command: "x", shared: true, runOn: "location" },
		off: { command: "x", enabled: false },
	}));
	const owner = await host.owner();
	const errors = (await until(owner.errors, (value) => value.length > 0)).join("\n");
	assert.equal(owner.errors.value.length, 5, errors);
	assert.match(errors, /invalid server name/);
	assert.match(errors, /needs either "command"/);
	assert.match(errors, /cimd/);
	assert.match(errors, /runOn is for stdio servers/);
	assert.match(errors, /shared server cannot run where each conversation works/);
	// Nothing runs before a session leases it; then only the valid, enabled server.
	assert.deepEqual(owner.instances.value, []);
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [host.at("one")] }, TEST);
	const servers = await until(s1.servers, isUp("good"));
	assert.deepEqual(
		servers.map((instance) => instance.server),
		["good"],
	);
});

test("unshared servers run per session and location, shared ones once; roots and calls", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths), browser: stdio(paths, { shared: true }) }));
	const one = host.at("one");
	const two = host.at("two");
	const s1 = await host.worker("s1");
	const s2 = await host.worker("s2");
	await s1.setLocations({ locations: [one] }, TEST);
	await s2.setLocations({ locations: [two] }, TEST);
	await until(s1.servers, (value) => isUp("files")(value) && isUp("browser")(value));
	const owner = await host.owner();
	const all = await until(owner.instances, (value) => isUp("files", 2)(value) && isUp("browser")(value));
	assert.equal(all.length, 3);
	assert.equal(host.starts().length, 3);
	const files = all.find((instance) => instance.server === "files" && instance.location?.cwd === one.cwd)!;
	assert.deepEqual(files.runsOn, "host");
	assert.deepEqual(
		files.tools.map((tool) => tool.name),
		["echo", "whoami", "crash", "grow"],
	);
	assert.equal(all.find((instance) => instance.server === "browser")!.location, null);
	// Each session's own process, at its location with its cwd as the root; the shared one has no roots.
	const first = await whoami(s1, one, "files");
	assert.notEqual(first.pid, (await whoami(s2, two, "files")).pid);
	assert.equal(first.cwd, one.cwd);
	assert.deepEqual(first.roots, [{ uri: pathToFileURL(one.cwd).href }]);
	assert.equal((await whoami(s1, one, "browser")).pid, (await whoami(s2, two, "browser")).pid);
	assert.equal((await whoami(s1, one, "browser")).roots, null);
	assert.equal(
		textOf(await s1.call({ location: one, server: "files", tool: "echo", args: { text: "hi" } }, TEST)),
		"echo: hi",
	);
	// Another session's location is not leased by this worker.
	await assert.rejects(s1.call({ location: two, server: "files", tool: "echo", args: {} }, TEST), /No MCP servers/);
});

test("a session's lock changes its leased servers live: only the picked ones, all again when unlocked", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths), notes: stdio(paths) }));
	const here = host.at("here");
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [here] }, TEST);
	await until(s1.servers, (value) => isUp("files")(value) && isUp("notes")(value));
	const lock = { mcp: ["files"], projectMcp: false, instructions: false, capabilities: [] };
	await host.lock("s1", lock);
	await until(s1.servers, (value) => isUp("files")(value) && !value.some((instance) => instance.server === "notes"));
	await assert.rejects(s1.call({ location: here, server: "notes", tool: "echo", args: {} }, TEST));
	assert.equal(
		textOf(await s1.call({ location: here, server: "files", tool: "echo", args: { text: "picked" } }, TEST)),
		"echo: picked",
	);
	// Picking another server (the link edited in place), then unlocking.
	await host.lock("s1", { ...lock, mcp: ["notes"] });
	await until(s1.servers, (value) => isUp("notes")(value) && !value.some((instance) => instance.server === "files"));
	await host.lock("s1", null);
	await until(s1.servers, (value) => isUp("files")(value) && isUp("notes")(value));
});

test("processes end with their instances: a location left out, the view's end, the host's shutdown", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths), browser: stdio(paths, { shared: true }) }));
	const one = host.at("one");
	const two = host.at("two");
	const owner = await host.owner();
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [one, two] }, TEST);
	await until(owner.instances, (value) => isUp("files", 2)(value) && isUp("browser")(value));
	const atOne = (await whoami(s1, one, "files")).pid;
	const atTwo = (await whoami(s1, two, "files")).pid;
	const shared = (await whoami(s1, one, "browser")).pid;
	await s1.setLocations({ locations: [one] }, TEST);
	await until(owner.instances, (value) => status(value, "files").length === 1);
	await exited(atTwo);
	// The worker's reference goes (its link closed): the view ends and releases its leases.
	s1.release();
	const left = await until(owner.instances, (value) => status(value, "files").length === 0);
	assert.deepEqual(status(left, "browser"), ["connected"]);
	await exited(atOne);
	assert.equal(alive(shared), true);
	await host.shutdown();
	await exited(shared);
});

test("editing mcp.json restarts a changed server and closes a removed one", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths), docs: stdio(paths) }));
	const one = host.at("one");
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [one] }, TEST);
	const before = await until(s1.servers, (value) => isUp("files")(value) && isUp("docs")(value));
	const files = (await whoami(s1, one, "files")).pid;
	const docs = (await whoami(s1, one, "docs")).pid;
	host.configure((paths) => ({ files: stdio(paths, { timeout: 30 }) }));
	const after = await until(
		s1.servers,
		(value) =>
			value.length === 1 && isUp("files")(value) && value[0]!.id !== before.find((i) => i.server === "files")!.id,
	);
	assert.equal(after[0]!.server, "files");
	await exited(files);
	await exited(docs);
	assert.notEqual((await whoami(s1, one, "files")).pid, files);
});

test("generations: only the running current one sets and calls; an older view's end leaves the newer lease", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const older = await host.worker("s1", 1);
	await older.setLocations({ locations: [one] }, TEST);
	const [instance] = await until(older.servers, isUp("files"));
	const pid = (await whoami(older, one, "files")).pid;
	// The session's worker restarts: generation 2 runs now.
	const newer = await host.worker("s1", 2);
	await expectChord(older.setLocations({ locations: [one] }, TEST), "forbidden");
	await expectChord(older.call({ location: one, server: "files", tool: "echo", args: {} }, TEST), "forbidden");
	await newer.setLocations({ locations: [one] }, TEST);
	assert.equal((await until(newer.servers, isUp("files")))[0]!.id, instance!.id);
	assert.equal((await whoami(newer, one, "files")).pid, pid);
	// The older view really ends (another principal: its own object), and releases only its own generation's leases.
	older.release();
	await until(
		host.fixture.host.references(Mcp),
		(references) => !references.some((ref) => ref.principal?.kind === "worker" && ref.principal.generation === 1),
	);
	const leases = await settled(host.manager.leases);
	assert.deepEqual(
		leases.map((lease) => [lease.session, lease.location.cwd]),
		[["s1", one.cwd]],
	);
	assert.equal(alive(pid), true);
	assert.equal(host.starts().length, 1);
	// The manager's own rule, decided on its line: of two generations' concurrent calls, the newer one's leases stay.
	const caller = (generation: number) => ({ session: "s9", generation, incarnation: `i${generation}` });
	await Promise.allSettled([
		host.manager.setLocations({ ...caller(4), locations: [one] }, TEST),
		host.manager.setLocations({ ...caller(3), locations: [host.at("three")] }, TEST),
	]);
	assert.deepEqual(
		host.manager.leases.value.filter((lease) => lease.session === "s9").map((lease) => lease.location.cwd),
		[one.cwd],
	);
	await expectChord(host.manager.setLocations({ ...caller(3), locations: [one] }, TEST), "forbidden");
	await host.manager.setLocations({ ...caller(4), locations: [] }, TEST);
});

test("a worker asking before its start is published waits: then it sets, or a newer generation refuses it", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const early = await host.worker("s1", 1, { stale: true });
	let settledFirst = false;
	const first = early.setLocations({ locations: [one] }, TEST).finally(() => {
		settledFirst = true;
	});
	await settled(host.manager.leases);
	assert.equal(settledFirst, false);
	await host.running("s1", 1);
	await first;
	await until(early.servers, isUp("files"));
	// Another session's worker waits, and the generation published instead is newer.
	const late = await host.worker("s2", 1, { stale: true });
	const refused = late.setLocations({ locations: [one] }, TEST);
	await host.running("s2", 2);
	await expectChord(refused, "forbidden");
	// Releasing the reference ends a waiting call.
	const gone = await host.worker("s3", 1, { stale: true });
	const waiting = gone.setLocations({ locations: [one] }, TEST);
	gone.release();
	await assert.rejects(waiting);
	assert.deepEqual(
		(await settled(host.manager.leases)).map((lease) => lease.session),
		["s1"],
	);
});

test("an invalid mcp.json keeps the last valid servers, also across a reload", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [one] }, TEST);
	const [instance] = await until(s1.servers, isUp("files"));
	const pid = (await whoami(s1, one, "files")).pid;
	host.write("{ half saved");
	const owner = await host.owner();
	await until(owner.errors, (errors) => errors.some((error) => /keeping the last valid servers/.test(error)));
	await host.fixture.reload([{ ...mcpServer }]);
	const [after] = await until(s1.servers, (value) => isUp("files")(value) && host.starts().length === 2);
	assert.equal(after!.id, instance!.id);
	assert.equal(alive(pid), false);
	// The restarted reader reads the half-saved file once more before it reports it.
	await until(owner.errors, (errors) =>
		/Invalid mcp.json syntax; keeping the last valid servers/.test(errors.join("\n")),
	);
});

test("a view outlives its last reference by the linger: a worker re-taking it keeps its processes", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	await host.running("s1", 1);
	// One worker host (one incarnation) whose object lets go of the view and takes it again.
	const worker = host.fixture.client({ kind: "worker", session: "s1", generation: 1 });
	const first = await holdWith(worker, Mcp, {}, ...MCP_WORKER);
	await first.setLocations({ locations: [one] }, TEST);
	await until(first.servers, isUp("files"));
	const pid = (await whoami(first, one, "files")).pid;
	first.release();
	const again = await holdWith(worker, Mcp, {}, ...MCP_WORKER);
	assert.equal((await whoami(again, one, "files")).pid, pid);
	assert.equal(host.starts().length, 1);
	again.release();
});

test("another incarnation of the same generation takes the lease; the first one's calls are refused", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	// Two hosts with one principal: two incarnations of one worker generation (one view object).
	const first = await host.worker("s1", 2);
	await first.setLocations({ locations: [one] }, TEST);
	await until(first.servers, isUp("files"));
	const second = await host.worker("s1", 2);
	await second.setLocations({ locations: [one] }, TEST);
	await expectChord(
		first.call({ location: one, server: "files", tool: "echo", args: { text: "x" } }, TEST),
		"forbidden",
	);
	assert.equal(
		textOf(await second.call({ location: one, server: "files", tool: "echo", args: { text: "x" } }, TEST)),
		"echo: x",
	);
});

test("a reload of the plugin keeps the leases and the tools: the new supervisor starts what they use", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [one] }, TEST);
	const [before] = await until(s1.servers, isUp("files"));
	let fewest = before!.tools.length;
	const stop = follow(s1.servers, (servers) => {
		fewest = Math.min(fewest, servers[0]?.tools.length ?? 0);
	});
	// The manager's memento of the listed tools is written a moment after the list changed: let it catch up.
	await settled(host.manager.instances);
	// A new facet value: a reload, not the same code again.
	await host.fixture.reload([{ ...mcpServer }]);
	const [after] = await until(s1.servers, (value) => isUp("files")(value) && host.starts().length === 2);
	stop();
	assert.equal(after!.id, before!.id);
	assert.equal(fewest, 4);
	assert.equal(
		textOf(await s1.call({ location: one, server: "files", tool: "echo", args: { text: "again" } }, TEST)),
		"echo: again",
	);
});

test("guests get no MCP servers", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const error = await failureOf(host.fixture.client(GUEST).hold(Mcp, {}, TEST));
	assert.equal(error.code, "forbidden");
});
