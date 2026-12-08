// Tests of the supervisor's bounded `logs/server.log` rotation: `openServerLog` rotates `server.log` to
// `server.log.previous` at 1 MiB (`MAX_SERVER_LOG_BYTES`), retaining the newest 256 KiB tail, and the supervisor keeps
// `server.log` bounded while a child streams past 1 MiB and restarts.

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { promisify } from "node:util";
import { SUPERVISOR } from "../../src/install.ts";
import { MAX_SERVER_LOG_BYTES, openServerLog } from "../../src/supervisor.ts";

const run = promisify(execFile);

let dir: string | undefined;

afterEach(async () => {
	if (dir !== undefined) await rm(dir, { recursive: true, force: true });
	dir = undefined;
});

describe("the supervisor's server.log rotation", () => {
	it("rotates server.log to server.log.previous at MAX_SERVER_LOG_BYTES, retaining a line-aligned tail in 0600", async () => {
		dir = await mkdtemp(join(tmpdir(), "p3-supervisor-log-"));
		const logPath = join(dir, "server.log");
		const previousPath = `${logPath}.previous`;
		const maxBytes = 4096;
		const retainBytes = 1024;
		const log = openServerLog(logPath, { maxBytes, retainBytes });
		try {
			for (let index = 0; index < 80; index++) {
				log.write(`line-${String(index).padStart(3, "0")} ${"a".repeat(64)}\n`);
			}
		} finally {
			log.close();
		}

		const currentInfo = await stat(logPath);
		const previousInfo = await stat(previousPath);
		assert.ok(currentInfo.size <= maxBytes, `current size ${currentInfo.size} exceeded ${maxBytes}`);
		assert.ok(previousInfo.size <= maxBytes, `previous size ${previousInfo.size} exceeded ${maxBytes}`);
		if (process.platform !== "win32") {
			assert.equal(currentInfo.mode & 0o777, 0o600);
			assert.equal(previousInfo.mode & 0o777, 0o600);
		}

		const currentText = await readFile(logPath, "utf8");
		const previousText = await readFile(previousPath, "utf8");
		assert.match(currentText, /^line-\d{3} /);
		assert.match(currentText, /line-079 /);
		assert.match(previousText, /line-/);
	});

	it("rotates a pre-existing oversized server.log on open and bounds single writes larger than maxBytes", async () => {
		dir = await mkdtemp(join(tmpdir(), "p3-supervisor-oversized-"));
		const logPath = join(dir, "server.log");
		const previousPath = `${logPath}.previous`;
		const oversized = `${"x".repeat(MAX_SERVER_LOG_BYTES + 8192)}\ntail-marker\n`;
		await writeFile(logPath, oversized, { mode: 0o644 });

		const log = openServerLog(logPath);
		try {
			const afterOpen = await stat(logPath);
			assert.ok(afterOpen.size <= 256 * 1024);
			assert.equal((await stat(previousPath)).size, Buffer.byteLength(oversized));
			assert.match(await readFile(logPath, "utf8"), /tail-marker\n$/);

			// A single write larger than MAX_SERVER_LOG_BYTES stays bounded as well.
			log.write(`${"y".repeat(MAX_SERVER_LOG_BYTES + 4096)}\nfinal-line\n`);
		} finally {
			log.close();
		}

		const finalStat = await stat(logPath);
		assert.ok(finalStat.size <= MAX_SERVER_LOG_BYTES);
		assert.match(await readFile(logPath, "utf8"), /final-line\n$/);
	});

	it("bounds logs/server.log at 1 MiB across child output bursts and a crash restart in the real supervisor", async () => {
		dir = await mkdtemp(join(tmpdir(), "p3-supervisor-proc-"));
		const marker = join(dir, "attempt-count");
		const childScript = join(dir, "fake-server.mjs");
		await writeFile(
			childScript,
			`import { readFileSync, writeFileSync, writeSync } from "node:fs";
const count = Number(readFileSync(${JSON.stringify(marker)}, "utf8"));
writeFileSync(${JSON.stringify(marker)}, String(count + 1));
process.send?.("listening");
const line = "server-burst-" + count + " " + "z".repeat(1000) + "\\n";
for (let i = 0; i < 700; i++) writeSync(1, line);
process.exit(count === 0 ? 2 : 0);
`,
		);
		await writeFile(marker, "0");

		await run(process.execPath, [...SUPERVISOR, dir, childScript], { timeout: 30_000 });

		const logPath = join(dir, "logs", "server.log");
		const previousPath = `${logPath}.previous`;
		const currentInfo = await stat(logPath);
		const previousInfo = await stat(previousPath);
		assert.ok(currentInfo.size <= MAX_SERVER_LOG_BYTES, `server.log was ${currentInfo.size} bytes`);
		assert.ok(previousInfo.size <= MAX_SERVER_LOG_BYTES, `server.log.previous was ${previousInfo.size} bytes`);
		assert.match(await readFile(previousPath, "utf8"), /supervisor: the server exited with 2|server-burst-0/);
		assert.match(await readFile(logPath, "utf8"), /server-burst-1/);
	});
});
