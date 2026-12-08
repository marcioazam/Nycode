import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LOCAL_CHALLENGE_PATH, LOCAL_CLAIM_PATH, localOwnerSignIn } from "../../../../src/runtime/owner/local-owner.ts";

function startStreamingServer(
	handler: (url: string, write: (chunk: Buffer) => void) => void,
): Promise<{ url: URL; close: () => Promise<void> }> {
	return new Promise((resolve, reject) => {
		const server = createServer((req, res) => {
			if (req.url === LOCAL_CHALLENGE_PATH) {
				handler(req.url, (chunk) => res.write(chunk));
				return;
			}
			if (req.url === LOCAL_CLAIM_PATH) {
				handler(req.url, (chunk) => res.write(chunk));
				return;
			}
			res.writeHead(404).end();
		});
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const port = (server.address() as AddressInfo).port;
			resolve({
				url: new URL(`http://127.0.0.1:${port}`),
				close: () => {
					server.closeAllConnections();
					return new Promise<void>((done) => server.close(() => done()));
				},
			});
		});
	});
}

test("localOwnerSignIn rejects oversized streaming challenge and claim responses promptly", async (t) => {
	const dataDir = await mkdtemp(join(tmpdir(), "p2-local-owner-cap-"));
	t.after(() => rm(dataDir, { recursive: true, force: true }));
	await writeFile(join(dataDir, "owner-key"), "a".repeat(64), { mode: 0o600 });

	const chunk = Buffer.alloc(8 * 1024, "x");
	const timers: NodeJS.Timeout[] = [];
	t.after(() => {
		for (const timer of timers) clearInterval(timer);
	});

	// Oversized claim response that never ends: must reject well before the 10 s timeout.
	const claimServer = createServer((req, res) => {
		if (req.url === LOCAL_CHALLENGE_PATH) {
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ challenge: "c".repeat(32) }));
			return;
		}
		if (req.url === LOCAL_CLAIM_PATH) {
			res.writeHead(200, { "Set-Cookie": "p2_owner_1=local.test" });
			res.write(chunk);
			const timer = setInterval(() => {
				if (!res.destroyed) res.write(chunk);
			}, 5);
			timers.push(timer);
			res.on("close", () => clearInterval(timer));
			return;
		}
		res.writeHead(404).end();
	});
	await new Promise<void>((resolve) => claimServer.listen(0, "127.0.0.1", resolve));
	t.after(() => {
		claimServer.closeAllConnections();
		return new Promise<void>((resolve) => claimServer.close(() => resolve()));
	});
	const claimPort = (claimServer.address() as AddressInfo).port;
	const claimStart = Date.now();
	await assert.rejects(localOwnerSignIn(new URL(`http://127.0.0.1:${claimPort}`), dataDir), /response too large/i);
	assert.ok(Date.now() - claimStart < 5_000, "claim rejection must not wait for the 10 s timeout");

	// Oversized challenge response that never ends.
	const challengeServer = await startStreamingServer((_path, write) => {
		write(chunk);
		const timer = setInterval(() => write(chunk), 5);
		timers.push(timer);
	});
	t.after(() => challengeServer.close());
	const challengeStart = Date.now();
	await assert.rejects(localOwnerSignIn(challengeServer.url, dataDir), /response too large/i);
	assert.ok(Date.now() - challengeStart < 5_000, "challenge rejection must not wait for the 10 s timeout");
});
