// Regression test for S05R1-1: verifySessions must stop workers it started for sessions
// that were not running before verification, instead of calling restart() and leaving idle child workers alive.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { CHAT_PARTICIPANT, Chat } from "../../../plugins/chat/contract.ts";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import { dataReport } from "../../../scripts/data-report.ts";
import { verifySessions } from "../../../scripts/verify-sessions.ts";
import { startServer } from "../../../src/hosts/server.ts";
import { Hosts } from "../../../src/runtime/server/server.ts";
import { clientHost, holdWith, localOwner, until } from "../helpers.ts";

test("verifySessions stops workers it started for previously stopped sessions", { timeout: 30_000 }, async (t) => {
	const root = await mkdtemp(join(tmpdir(), "p2-verify-sessions-"));
	const dataDir = join(root, "data");
	const workspace = join(root, "workspace");
	await mkdir(workspace, { recursive: true });
	t.after(() => rm(root, { recursive: true, force: true }));

	// Seed two sessions with persisted conversation turns, then shut the server down so both workers are stopped.
	const seedServer = await startServer({ dataDir, port: 0, fake: true, web: false });
	let firstId: string;
	let secondId: string;
	try {
		const owner = clientHost(await localOwner(seedServer));
		const sessions = await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER);
		const first = await sessions.create({ cwd: workspace }, BACKGROUND_CONTEXT);
		const second = await sessions.create({ cwd: workspace }, BACKGROUND_CONTEXT);
		firstId = first.id;
		secondId = second.id;
		for (const id of [firstId, secondId]) {
			const chat = await holdWith(owner, Chat, { session: id, conversation: 1 }, ...CHAT_PARTICIPANT);
			await chat.send({ text: `hello ${id}`, requestId: `req-${id}` }, BACKGROUND_CONTEXT);
			await until(chat.view, (view) => (view?.entries.length ?? 0) >= 2);
			chat.release();
		}
		sessions.release();
		await owner.close(BACKGROUND_CONTEXT);
	} finally {
		await seedServer.close();
	}

	// Start a fresh server on the same data directory with a long idle timeout so idle workers are not reaped.
	const server = await startServer({ dataDir, port: 0, fake: true, web: false, idleMs: 60_000 });
	t.after(() => server.close());
	const hosts = server.host.hold(Hosts, {}, BACKGROUND_CONTEXT);
	t.after(() => hosts.release());

	assert.notEqual(hosts.workers.value[firstId]?.running, true, "first session starts stopped");
	assert.notEqual(hosts.workers.value[secondId]?.running, true, "second session starts stopped");

	const report = dataReport(dataDir);
	const problems = await verifySessions(`http://127.0.0.1:${server.port}`, report, dataDir);
	assert.deepEqual(problems, []);

	// Both sessions were stopped before verification: verifySessions must stop them again instead of leaving them running.
	assert.notEqual(hosts.workers.value[firstId]?.running, true, "first session worker must be stopped after verify");
	assert.notEqual(hosts.workers.value[secondId]?.running, true, "second session worker must be stopped after verify");
});
