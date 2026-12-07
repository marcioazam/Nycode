// A project's `.nycode/mcp.json` checked against the owner's servers (plugins/mcp/config/project.ts): what it may add (stdio
// servers at its location), what it may change (`enabled` of the owner's servers), and each rule that refuses the rest.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { NodeExecutionEnv } from "@nycode/durable/env/node";
import { BACKGROUND_CONTEXT, type Context, type Location } from "@p2/app/v1";
import { parseOwnerConfig } from "../../../plugins/mcp/config/config.ts";
import { parseProjectConfig } from "../../../plugins/mcp/config/project.ts";
import { PROJECT_FILE_MAX_CHARS } from "../../../plugins/mcp/contract.ts";
import { projectFiles } from "../../../plugins/mcp/worker.ts";

const OWNER = parseOwnerConfig(
	JSON.stringify({
		mcpServers: {
			files: { command: "files-server" },
			off: { command: "off-server", enabled: false },
			"my-docs": { url: "https://example.com/mcp" },
		},
	}),
);

const project = (servers: Record<string, unknown>) =>
	parseProjectConfig(JSON.stringify({ mcpServers: servers }), OWNER);

test("a project adds stdio servers and sets enabled of the owner's; host variables stay as written", () => {
	const config = project({
		lint: { command: "lint-server", args: ["--fix"], env: { TOKEN: `\${SECRET}` } },
		later: { command: "later-server", enabled: false },
		files: { enabled: false },
		off: { enabled: true },
		"my-docs": {},
	});
	assert.deepEqual(config.errors, []);
	assert.deepEqual(
		config.servers.map((server) => [server.name, server.config.command, server.config.args, server.config.env]),
		[["lint", "lint-server", ["--fix"], { TOKEN: `\${SECRET}` }]],
	);
	// An entry without `enabled` is an override that changes nothing.
	assert.deepEqual(
		[...config.enabled],
		[
			["files", false],
			["off", true],
		],
	);
});

test("each rule refuses what it should, naming the server and why; the other entries still count", () => {
	const config = project({
		remote: { url: "https://example.com/mcp" },
		placed: { command: "x", runOn: "host" },
		everywhere: { command: "x", shared: true },
		signed: { command: "x", oauth: { clientId: "c" } },
		provided: { command: "x", auth: { provider: "radius" } },
		files: { command: "other-files" },
		off: { enabled: true, args: ["x"] },
		"my-docs": { enabled: "yes" },
		ghost: { enabled: true },
		my_docs: { command: "x" },
		"bad name!": { command: "x" },
		kept: { command: "kept-server" },
	});
	assert.deepEqual(
		config.servers.map((server) => server.name),
		["kept"],
	);
	const errors = config.errors.join("\n");
	assert.equal(config.errors.length, 11, errors);
	for (const error of config.errors) assert.match(error, /^\.nycode\/mcp\.json: /);
	assert.match(errors, /server "remote": HTTP servers are for the owner's mcp\.json/);
	assert.match(errors, /server "placed": "runOn" is for the owner's mcp\.json/);
	assert.match(errors, /server "everywhere": "shared" is for the owner's mcp\.json/);
	assert.match(errors, /server "signed": "oauth" is for the owner's mcp\.json/);
	assert.match(errors, /server "provided": "auth" is for the owner's mcp\.json/);
	assert.match(errors, /server "files": the owner's mcp\.json defines it/);
	assert.match(errors, /server "off": an override can only set "enabled"/);
	assert.match(errors, /server "my-docs": enabled must be a boolean/);
	assert.match(errors, /server "ghost": needs "command", or a server of the owner's mcp\.json to override/);
	assert.match(errors, /server "my_docs": its tools would be named like those of "my-docs"/);
	assert.match(errors, /invalid server name/);
	assert.deepEqual([...config.enabled], []);
});

test("a file that is no configuration is one error, and nothing else", () => {
	for (const [text, why] of [
		["{", /Invalid \.nycode\/mcp\.json syntax/],
		["[]", /\.nycode\/mcp\.json must be an object/],
		['{ "mcpServers": [] }', /"mcpServers" must be an object/],
	] as const) {
		const config = parseProjectConfig(text, OWNER);
		assert.deepEqual([config.servers, [...config.enabled]], [[], []]);
		assert.equal(config.errors.length, 1);
		assert.match(config.errors[0]!, why);
	}
	// Comments are allowed, as in the owner's file.
	assert.deepEqual(parseProjectConfig('{ // none\n "mcpServers": {} }', OWNER).errors, []);
});

/** A `NodeExecutionEnv` that counts every byte delivered by `readTextFile` and `openBinaryReader`. */
class CountingEnv extends NodeExecutionEnv {
	bytesRead = 0;

	override async readTextFile(path: string, context: Context) {
		const result = await super.readTextFile(path, context);
		if (result.ok) this.bytesRead += Buffer.byteLength(result.value, "utf8");
		return result;
	}

	override async openBinaryReader(path: string, options: { noFollow?: boolean } | undefined, context: Context) {
		const opened = await super.openBinaryReader(path, options, context);
		if (!opened.ok) return opened;
		const inner = opened.value;
		const self = this;
		return {
			ok: true as const,
			value: {
				info: (ctx: Context) => inner.info(ctx),
				scanLines: (opts: { startLine: number; endLine?: number }, ctx: Context) => inner.scanLines(opts, ctx),
				close: (ctx: Context) => inner.close(ctx),
				async read(offset: number, length: number, ctx: Context) {
					const chunk = await inner.read(offset, length, ctx);
					if (chunk.ok) self.bytesRead += chunk.value.byteLength;
					return chunk;
				},
			},
		};
	}
}

test("projectFiles rejects oversized .nycode/mcp.json without buffering the whole file", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "p2-mcp-project-"));
	t.after(() => rm(root, { recursive: true, force: true }));

	const run = async (name: string, content?: string) => {
		const cwd = join(root, name);
		await mkdir(join(cwd, ".nycode"), { recursive: true });
		if (content !== undefined) await writeFile(join(cwd, ".nycode", "mcp.json"), content, "utf8");
		const env = new CountingEnv({ cwd });
		const location: Location = { env: null, cwd };
		const found = await projectFiles([location], { at: async () => env }, BACKGROUND_CONTEXT);
		return { found, bytesRead: env.bytesRead, location };
	};

	// Huge file (> 3 * PROJECT_FILE_MAX_CHARS): rejected before reading body bytes.
	const huge = await run("huge", "a".repeat(2 * 1024 * 1024));
	assert.deepEqual(huge.found, [
		{ location: huge.location, error: `larger than ${PROJECT_FILE_MAX_CHARS} characters` },
	]);
	assert.ok(
		huge.bytesRead <= PROJECT_FILE_MAX_CHARS + 1,
		`expected at most ${PROJECT_FILE_MAX_CHARS + 1} bytes read, got ${huge.bytesRead}`,
	);

	// Oversized ASCII file between 1x and 3x max chars: stops at PROJECT_FILE_MAX_CHARS + 1 bytes.
	const medium = await run("medium", "b".repeat(400 * 1024));
	assert.deepEqual(medium.found, [
		{ location: medium.location, error: `larger than ${PROJECT_FILE_MAX_CHARS} characters` },
	]);
	assert.ok(
		medium.bytesRead <= PROJECT_FILE_MAX_CHARS + 1,
		`expected at most ${PROJECT_FILE_MAX_CHARS + 1} bytes read, got ${medium.bytesRead}`,
	);

	// Exact limit (ASCII) and multi-byte UTF-8 at exact char limit both succeed.
	const exactAscii = "c".repeat(PROJECT_FILE_MAX_CHARS);
	const exact = await run("exact", exactAscii);
	assert.deepEqual(exact.found, [{ location: exact.location, text: exactAscii }]);

	const exactUtf8 = "\u4e2d".repeat(PROJECT_FILE_MAX_CHARS);
	const utf8 = await run("utf8", exactUtf8);
	assert.deepEqual(utf8.found, [{ location: utf8.location, text: exactUtf8 }]);

	// Missing file produces no entry.
	const missing = await run("missing");
	assert.deepEqual(missing.found, []);
});
