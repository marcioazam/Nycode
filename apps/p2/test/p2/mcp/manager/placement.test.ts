// Placement of the MCP manager's servers: environments not in envs.json fail, HTTP servers connect with host
// variables (per session when unshared) or ask to sign in, a project's mcp.json runs at its location and turns the
// owner's servers on and off there, a lease gets servers only where its session works (its subagents' own locations
// included), environments start servers through a local nycode-env daemon. The harness: host.ts.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { Connection } from "@nycode/env";
import { mcpServerFacet } from "../../../../plugins/mcp/server.ts";
import { TEST, until } from "../../helpers.ts";
import { DAEMON, exited, FIXTURE, isUp, LINGER_MS, mcpHost, status, stdio, textOf, whoami } from "./host.ts";

test("placement: environments not in envs.json fail; HTTP servers connect with host variables, per session when unshared, or ask to sign in", async (t) => {
	const authorizations: (string | undefined)[] = [];
	const sessions = new Set<string>();
	const http = createServer((request, response) => {
		if (request.url === "/locked") return void response.writeHead(401).end();
		if (request.method !== "POST") return void response.writeHead(405).end();
		authorizations.push(request.headers.authorization);
		let body = "";
		request.on("data", (chunk: Buffer) => {
			body += chunk.toString();
		});
		request.on("end", () => {
			const message = JSON.parse(body) as { id?: number; method: string };
			if (message.id === undefined) return void response.writeHead(202).end();
			const result =
				message.method === "initialize"
					? {
							protocolVersion: "2025-06-18",
							capabilities: { tools: {} },
							serverInfo: { name: "http-fixture", version: "1.0.0" },
						}
					: message.method === "tools/list"
						? { tools: [{ name: "lookup", inputSchema: { type: "object" } }] }
						: { content: [{ type: "text", text: "found" }] };
			// Each `initialize` opens one MCP session: one per connection of the client.
			const session = message.method === "initialize" ? `m${sessions.size}` : undefined;
			if (session !== undefined) sessions.add(`${request.url}:${session}`);
			response.writeHead(200, {
				"content-type": "application/json",
				...(session === undefined ? {} : { "mcp-session-id": session }),
			});
			response.end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }));
		});
	});
	await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
	t.after(() => new Promise((resolve) => http.close(resolve)));
	const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
	process.env.P2_MCP_TEST_TOKEN = "secret-token";
	t.after(() => delete process.env.P2_MCP_TEST_TOKEN);
	const host = await mcpHost(t, (paths) => ({
		here: stdio(paths),
		gpu: stdio(paths, { runOn: { env: "gpu" } }),
		docs: { url: `${base}/mcp`, headers: { Authorization: `Bearer \${P2_MCP_TEST_TOKEN}` } },
		mine: { url: `${base}/mine`, shared: false },
		locked: { url: `${base}/locked` },
	}));
	const remote = { env: "remote", cwd: "/work" };
	const s1 = await host.worker("s1", 1, { env: "remote" });
	const s2 = await host.worker("s2");
	await s1.setLocations({ locations: [remote] }, TEST);
	await s2.setLocations({ locations: [host.at("two")] }, TEST);
	const servers = await until(
		s1.servers,
		(value) =>
			value.length === 5 && isUp("docs")(value) && isUp("mine")(value) && status(value, "locked")[0] === "sign-in",
	);
	for (const server of ["here", "gpu"]) {
		const instance = servers.find((candidate) => candidate.server === server)!;
		assert.equal(instance.status, "failed");
		// The worker's view leaves the owner's error out.
		assert.equal(instance.error, undefined);
	}
	assert.deepEqual(servers.find((instance) => instance.server === "here")!.runsOn, { env: "remote" });
	assert.deepEqual(servers.find((instance) => instance.server === "gpu")!.runsOn, { env: "gpu" });
	const owner = await host.owner();
	const all = await until(owner.instances, (value) => isUp("mine", 2)(value) && isUp("docs")(value));
	assert.deepEqual(
		all.filter((instance) => instance.server === "here" && instance.location?.env === "remote").map((i) => i.error),
		['environment "remote" is not in envs.json'],
	);
	// One shared docs connection for both sessions, one unshared one per session.
	assert.equal(status(all, "docs").length, 1);
	assert.equal([...sessions].filter((session) => session.startsWith("/mine:")).length, 2);
	// Only s2's own stdio server runs on this machine; s1's are on environments.
	await until(s2.servers, isUp("here"));
	assert.equal(host.starts().length, 1);
	assert.ok(authorizations.includes("Bearer secret-token"));
	assert.equal(textOf(await s1.call({ location: remote, server: "docs", tool: "lookup", args: {} }, TEST)), "found");
	// A call of a server waiting for a sign-in tells the model where the user signs in.
	await assert.rejects(
		s1.call({ location: remote, server: "locked", tool: "lookup", args: {} }, TEST),
		/needs a sign-in: ask the user to sign in from the MCP panel in p2's sidebar \(or at \/mcp\/sign-in\/locked on p2\)/,
	);
});

test("a project's mcp.json: its servers run at its location for its session, it turns the owner's on and off there, refusals are reported", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths), off: stdio(paths, { enabled: false }) }));
	const one = host.at("one");
	const two = host.at("two");
	const project = {
		location: one,
		text: JSON.stringify({
			mcpServers: {
				lint: { command: process.execPath, args: [FIXTURE], env: { MCP_FIXTURE_RAW: `\${HOME}` } },
				files: { enabled: false },
				off: { enabled: true },
				remote: { url: "https://example.com/mcp" },
			},
		}),
	};
	const s1 = await host.worker("s1");
	const s2 = await host.worker("s2");
	await s1.setLocations(
		{ locations: [one, two], projects: [project, { location: two, error: "permission denied" }] },
		TEST,
	);
	await s2.setLocations({ locations: [one] }, TEST);
	const servers = await until(
		s1.servers,
		(value) => value.length === 3 && value.every((i) => i.status === "connected"),
	);
	assert.deepEqual(
		servers.map((instance) => [instance.server, instance.source, instance.location?.cwd, instance.runsOn]),
		[
			["files", "owner", two.cwd, "host"],
			["lint", "project", one.cwd, "host"],
			["off", "owner", one.cwd, "host"],
		],
	);
	// The project's server runs at its location, its variables as written.
	const lint = await whoami(s1, one, "lint");
	assert.equal(lint.cwd, one.cwd);
	assert.equal(lint.vars.MCP_FIXTURE_RAW, `\${HOME}`);
	await assert.rejects(
		s1.call({ location: one, server: "files", tool: "echo", args: {} }, TEST),
		/MCP server "files" is not configured at/,
	);
	const errors = s1.errors.value.join("\n");
	assert.equal(s1.errors.value.length, 2, errors);
	assert.match(errors, /: \.nycode\/mcp\.json: server "remote": HTTP servers are for the owner's mcp\.json/);
	assert.match(errors, /: \.nycode\/mcp\.json: permission denied/);
	// Another session at the same location without a project: the owner's servers only; the owner sees every error.
	assert.deepEqual(
		(await until(s2.servers, isUp("files"))).map((instance) => instance.server),
		["files"],
	);
	const owner = await host.owner();
	assert.deepEqual(
		(await until(owner.errors, (value) => value.length === 2)).map((error) => error.startsWith("session s1: ")),
		[true, true],
	);
	// The project file gone: its server ends, the owner's servers are as configured again.
	await s1.setLocations({ locations: [one] }, TEST);
	await until(s1.servers, (value) => value.length === 1 && isUp("files")(value));
	await exited(lint.pid);
	assert.deepEqual(await until(s1.errors, (value) => value.length === 0), []);
});

test("a lease gets servers only on environments its session works on: its own, its subagents' own locations'", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const gpu = { env: "gpu", cwd: "/work" };
	const s1 = await host.worker("s1");
	await s1.setLocations({ locations: [one, gpu] }, TEST);
	const [here] = await until(s1.servers, isUp("files"));
	assert.equal(here!.location?.cwd, one.cwd);
	assert.deepEqual(s1.errors.value, ["gpu:/work: not where this session works"]);
	// A subagent working on gpu in its own location: the lease there gets its servers (gpu is not in envs.json).
	const child = {
		name: "own",
		conversationId: 2,
		model: "faux",
		thinkingLevel: "off",
		tools: [],
		location: { env: "gpu", cwd: "/elsewhere" },
		lastEntryId: 0,
	};
	await host.subagents("s1", [child]);
	const both = await until(s1.servers, (value) => value.length === 2);
	assert.deepEqual(both.map((instance) => [instance.location?.env ?? "this machine", instance.status]).sort(), [
		["gpu", "failed"],
		["this machine", "connected"],
	]);
	assert.deepEqual(await until(s1.errors, (value) => value.length === 0), []);
	// The subagent gone and the session moved to gpu: this machine is no longer where it works.
	await host.subagents("s1", []);
	await host.move("s1", "gpu");
	const moved = await until(s1.servers, (value) => value.length === 1 && value[0]!.location?.env === "gpu");
	assert.equal(moved[0]!.status, "failed");
	assert.deepEqual(s1.errors.value, [`${one.cwd}: not where this session works`]);
});

test("a remote session's local subagent (env null) gets MCP servers on this machine", async (t) => {
	const host = await mcpHost(t, (paths) => ({ files: stdio(paths) }));
	const one = host.at("one");
	const s1 = await host.worker("s1", 1, { env: "gpu" });
	await host.subagents("s1", [
		{
			name: "local-helper",
			conversationId: 2,
			model: "faux",
			thinkingLevel: "off",
			tools: [],
			location: { env: null, cwd: one.cwd },
			lastEntryId: 0,
		},
	]);
	await s1.setLocations({ locations: [one] }, TEST);
	const [here] = await until(s1.servers, isUp("files"));
	assert.equal(here!.location?.env, null);
	assert.equal(here!.location?.cwd, one.cwd);
	assert.deepEqual(s1.errors.value, []);
});

test(
	"environments: servers start through the environment's nycode-env daemon, on one connection that closes with the last instance",
	{ skip: existsSync(DAEMON) ? false : `no nycode-env daemon at ${DAEMON} (npm run build:daemon in packages/env)` },
	async (t) => {
		// The "environment" is this machine through a local daemon: no SSH, the same operations.
		const connections: Connection[] = [];
		const facet = mcpServerFacet(LINGER_MS, () => () => {
			const connection = new Connection({ command: [DAEMON] });
			connections.push(connection);
			return connection;
		});
		const host = await mcpHost(
			t,
			(paths) => ({ files: stdio(paths), tools: stdio(paths, { runOn: { env: "box" }, cwd: "~" }) }),
			{ envs: { box: { type: "ssh", host: "box.invalid" } }, facet },
		);
		const there = { env: "box", cwd: host.at("work").cwd };
		const s1 = await host.worker("s1", 1, { env: "box" });
		await s1.setLocations({ locations: [there] }, TEST);
		const servers = await until(s1.servers, (value) => isUp("files")(value) && isUp("tools")(value));
		assert.deepEqual(
			servers.map((instance) => [instance.server, instance.runsOn]),
			[
				["files", { env: "box" }],
				["tools", { env: "box" }],
			],
		);
		assert.equal(connections.length, 1);
		const daemon = (await connections[0]!.info()).pid;
		// Both run under the one daemon with the location as their root: `files` at the location, `tools` at its cwd `~`,
		// the environment's home.
		const files = await whoami(s1, there, "files");
		const tools = await whoami(s1, there, "tools");
		assert.deepEqual([files.ppid, tools.ppid], [daemon, daemon]);
		assert.equal(files.cwd, there.cwd);
		assert.deepEqual(files.roots, [{ uri: pathToFileURL(there.cwd).href }]);
		assert.equal(tools.cwd, homedir());
		assert.deepEqual(tools.roots, files.roots);
		assert.equal(
			textOf(await s1.call({ location: there, server: "files", tool: "echo", args: { text: "far" } }, TEST)),
			"echo: far",
		);
		// The last instance there closes the connection: the daemon ends, and the servers with it.
		await s1.setLocations({ locations: [] }, TEST);
		await exited(files.pid);
		await exited(tools.pid);
		await exited(daemon);
		assert.equal(connections.length, 1);
	},
);
