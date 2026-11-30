// Regression tests for s08-p3-signin-reload-revocation: revoking a sign-in must not leave
// pre-reload `/chord` WebSocket links open after `@nycode/p3-sign-in` reloads.

import assert from "node:assert/strict";
import { appendFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { createHost, type Host, webSocketLink } from "@nycode/chord";
import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import type { P3Principal } from "@nycode/p3/v1";
import { PLUGINS, WORKER } from "../../src/install.ts";
import { type RunningServer, type ServerError, startServer } from "../../src/server.ts";
import { eventually, IDLE_MS } from "../../test/support.ts";
import { Sessions } from "../sessions/contract.ts";
import { SignIns } from "./contract.ts";

const OWNER: P3Principal = { kind: "owner" };

type LinkClient = {
	readonly host: Host<P3Principal>;
	readonly closed: () => boolean;
	close(): Promise<void>;
};

/** Opens an authenticated `/chord` WebSocket client using bearer `token`. */
async function connectWithToken(port: number, token: string): Promise<LinkClient> {
	// Node's WebSocket (undici) takes an init object with headers; the DOM type knows only protocols.
	const init = { headers: { authorization: `Bearer ${token}` } } as unknown as string[];
	const socket = new WebSocket(`ws://127.0.0.1:${port}/chord`, init);
	let isClosed = false;
	socket.addEventListener("close", () => {
		isClosed = true;
	});
	const host = createHost<P3Principal>({
		readyTimeout: 1_000,
		onError: () => {},
	});
	host.connect(webSocketLink(socket), { principal: { kind: "server" } }, context);
	await host.load([], context);
	return {
		host,
		closed: () => isClosed,
		close: async () => {
			await host.close(context);
			if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close();
		},
	};
}

describe("sign-in revocation across plugin reload", () => {
	let tempRoot: string | undefined;
	let server: RunningServer | undefined;
	const clients: LinkClient[] = [];

	afterEach(async () => {
		for (const client of clients.splice(0)) await client.close();
		await server?.close(context);
		server = undefined;
		if (tempRoot !== undefined) {
			await rm(tempRoot, { recursive: true, force: true });
			tempRoot = undefined;
		}
	});

	it("closes pre-reload `/chord` links so no revoked sign-in survives a sign-in plugin reload", async () => {
		tempRoot = await mkdtemp(join(tmpdir(), "p3-signin-reload-"));
		const dataDir = join(tempRoot, "data");
		const pluginsDir = join(tempRoot, "plugins");
		await cp(PLUGINS, pluginsDir, {
			recursive: true,
			filter: (src) => !src.endsWith(".test.ts"),
		});
		const errors: ServerError[] = [];
		server = await startServer(
			{
				dataDir,
				roots: [{ path: pluginsDir, required: true }],
				port: 0,
				version: "test",
				worker: WORKER,
				workerIdleMs: IDLE_MS,
				onStop: () => {},
				onError: (error) => errors.push(error),
			},
			context,
		);

		const issue = (label: string) =>
			server!.runtime.host.root(
				async (ctx) => (await ctx.get(SignIns, {})).issue({ principal: OWNER, label, kind: "device" }, ctx),
				context,
			);
		const revoke = (id: string) =>
			server!.runtime.host.root(async (ctx) => (await ctx.get(SignIns, {})).revoke(id, ctx), context);

		const first = await issue("first");
		const second = await issue("second");
		const third = await issue("third");

		const link1 = await connectWithToken(server.port, first.token);
		clients.push(link1);
		const link2 = await connectWithToken(server.port, second.token);
		clients.push(link2);

		// Confirm both links work before revocation.
		const sessions1 = await link1.host.get(Sessions, {}, context);
		await sessions1.create({ title: "from-link-1" }, context);
		const sessions2 = await link2.host.get(Sessions, {}, context);
		await sessions2.create({ title: "from-link-2" }, context);

		// Baseline (no reload): revoking the first sign-in closes its open WebSocket.
		await revoke(first.id);
		await eventually(
			async () => link1.closed(),
			(closed) => closed,
		);
		await assert.rejects(sessions1.create({ title: "after-revoke-1" }, context));

		// Reload `@nycode/p3-sign-in` by modifying its server facet in the copied plugin root.
		await appendFile(join(pluginsDir, "sign-in", "server.ts"), "\nexport const _reloaded = 2;\n");
		await eventually(
			async () => {
				const result = await server!.runtime.apply(context);
				assert.equal(result.stopped, undefined);
				const step = result.steps.find((s) => s.name === "server");
				return step?.hosts.some(
					(h) => h.kind === "reloaded" && h.report.plugins.changed.includes("@nycode/p3-sign-in"),
				);
			},
			(reloaded) => reloaded === true,
		);

		// Revoke the second sign-in after the reload: its pre-reload link must be closed and unusable.
		await revoke(second.id);
		await eventually(
			async () => link2.closed(),
			(closed) => closed,
			2_000,
		);
		await assert.rejects(sessions2.create({ title: "after-revoke-2" }, context));

		// A still-valid sign-in can connect after the reload and is tracked for subsequent revocation.
		const link3 = await connectWithToken(server.port, third.token);
		clients.push(link3);
		const sessions3 = await link3.host.get(Sessions, {}, context);
		await sessions3.create({ title: "from-link-3" }, context);
		await revoke(third.id);
		await eventually(
			async () => link3.closed(),
			(closed) => closed,
			2_000,
		);
		await assert.rejects(sessions3.create({ title: "after-revoke-3" }, context));

		assert.deepEqual(errors, []);
	});
});
