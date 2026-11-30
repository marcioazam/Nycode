// Regression tests for S08F-002: the owner token file must self-heal at runtime when its
// sign-in is revoked or when the file on disk is deleted or corrupted, without restarting the server.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import { PLUGINS, WORKER } from "../../src/install.ts";
import { type RunningServer, type ServerError, startServer } from "../../src/server.ts";
import { eventually, IDLE_MS } from "../../test/support.ts";
import { SignIns } from "./contract.ts";
import { OWNER_LINK_PATH, ownerTokenFile } from "./owner.ts";

/** Posts to `/_p3/owner/link` using the token currently on disk in `dataDir/owner-token`. */
async function askOwnerLink(dataDir: string, port: number): Promise<Response | undefined> {
	const token = await readFile(ownerTokenFile(dataDir), "utf8")
		.then((text) => text.trim())
		.catch(() => undefined);
	if (!token) return undefined;
	return fetch(`http://127.0.0.1:${port}${OWNER_LINK_PATH}`, {
		method: "POST",
		headers: { authorization: `Bearer ${token}` },
	});
}

describe("owner token file runtime self-healing (S08F-002)", () => {
	let tempRoot: string | undefined;
	let server: RunningServer | undefined;

	afterEach(async () => {
		await server?.close(context);
		server = undefined;
		if (tempRoot !== undefined) {
			await rm(tempRoot, { recursive: true, force: true });
			tempRoot = undefined;
		}
	});

	it("re-issues and repairs owner-token after runtime revocation, deletion, or corruption without restart", async () => {
		tempRoot = await mkdtemp(join(tmpdir(), "p3-owner-token-heal-"));
		const dataDir = join(tempRoot, "data");
		const errors: ServerError[] = [];
		server = await startServer(
			{
				dataDir,
				roots: [{ path: PLUGINS, required: true }],
				port: 0,
				version: "test",
				worker: WORKER,
				workerIdleMs: IDLE_MS,
				onStop: () => {},
				onError: (error) => errors.push(error),
			},
			context,
		);

		const tokenPath = ownerTokenFile(dataDir);
		const initialToken = await eventually(
			async () =>
				readFile(tokenPath, "utf8")
					.then((text) => text.trim())
					.catch(() => undefined),
			(value): value is string => typeof value === "string" && value.includes("."),
		);

		// Baseline: initial owner token file works for `/_p3/owner/link`.
		const baseline = await askOwnerLink(dataDir, server.port);
		assert.equal(baseline?.status, 200);

		// 1. Revoke the owner token file's sign-in at runtime -> server repairs owner-token with a new valid sign-in.
		assert.ok(initialToken);
		const initialId = initialToken.slice(0, initialToken.indexOf("."));
		await server.runtime.host.root(async (ctx) => (await ctx.get(SignIns, {})).revoke(initialId, ctx), context);
		const afterRevoke = await eventually(
			async () => {
				const response = await askOwnerLink(dataDir, server!.port);
				return response?.status === 200 ? (await readFile(tokenPath, "utf8")).trim() : undefined;
			},
			(value): value is string => typeof value === "string" && value !== initialToken,
			2_000,
		);
		assert.notEqual(afterRevoke, initialToken);

		// 2. Delete owner-token on disk at runtime -> server recreates it with mode 0600 and a valid owner token.
		await rm(tokenPath);
		const afterDelete = await eventually(
			async () => {
				const response = await askOwnerLink(dataDir, server!.port);
				return response?.status === 200 ? (await readFile(tokenPath, "utf8")).trim() : undefined;
			},
			(value): value is string => typeof value === "string" && value.includes("."),
			2_000,
		);
		assert.equal((await stat(tokenPath)).mode & 0o777, 0o600);
		assert.notEqual(afterDelete, afterRevoke);

		// 3. Corrupt owner-token on disk at runtime -> server repairs it with a valid owner token.
		await writeFile(tokenPath, "corrupted-not-a-token\n", { mode: 0o600 });
		const afterCorrupt = await eventually(
			async () => {
				const response = await askOwnerLink(dataDir, server!.port);
				return response?.status === 200 ? (await readFile(tokenPath, "utf8")).trim() : undefined;
			},
			(value): value is string => typeof value === "string" && value !== "corrupted-not-a-token",
			2_000,
		);
		assert.notEqual(afterCorrupt, afterDelete);

		assert.deepEqual(errors, []);
	});
});
