import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	DEFAULT_COOLDOWN_MS,
	MAX_COOLDOWN_MS,
	markCooldown,
	pin,
	readState,
	resetAt,
	statePath,
} from "../../src/extensions/accounts/state.ts";

const T = Date.UTC(2026, 11, 2, 12, 0, 0);

describe("accounts/state", () => {
	let dir: string;
	let sp: string;
	let prevAgentDir: string | undefined;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-accounts-state-"));
		sp = join(dir, "state.json");
		prevAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
	});

	afterEach(() => {
		if (prevAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
		else process.env.NYCODE_CODING_AGENT_DIR = prevAgentDir;
		rmSync(dir, { recursive: true, force: true });
	});

	it("resolves statePath under NYCODE_CODING_AGENT_DIR", () => {
		process.env.NYCODE_CODING_AGENT_DIR = dir;
		expect(statePath()).toBe(join(dir, "multi-accounts-state.json"));
	});

	it("computes resetAt from headers, error text, caps, and defaults", () => {
		expect(resetAt({ "retry-after": "120" }, "", T)).toBe(T + 120_000);
		expect(resetAt({}, "429 Server requested 7147s retry delay (max: 60s).", T)).toBe(T + 7_147_000);
		expect(
			resetAt(
				{
					"anthropic-ratelimit-unified-5h-status": "rejected",
					"anthropic-ratelimit-unified-5h-reset": String(T / 1000 + 600),
					"retry-after": "5",
				},
				"",
				T,
			),
		).toBe(T + 600_000);
		expect(resetAt({}, "limit, reset in 7 minutes (at 12:07 UTC)", T)).toBe(T + 7 * 60_000);
		expect(resetAt({}, "rate limit (at 12:30 UTC)", T)).toBe(T + 30 * 60_000);
		expect(resetAt({}, "rate limit (at 11:30 UTC)", T)).toBe(T + MAX_COOLDOWN_MS);
		expect(resetAt(undefined, "overloaded", T)).toBe(T + DEFAULT_COOLDOWN_MS);
		expect(resetAt({ "retry-after": "999999" }, "", T)).toBe(T + MAX_COOLDOWN_MS);
		expect(resetAt({ "retry-after": "0" }, "", T)).toBe(T + DEFAULT_COOLDOWN_MS);
	});

	it("merges cooldowns, prunes expired cooldowns and old pins, and tolerates corrupt files", () => {
		expect(readState(sp, T)).toEqual({ cooldowns: {}, sticky: {} });

		markCooldown(sp, "a2", T + 1_000, T);
		markCooldown(sp, "a2", T + 500, T);
		expect(readState(sp, T).cooldowns.a2).toBe(T + 1_000);
		expect(readState(sp, T + 1_000).cooldowns.a2).toBeUndefined();

		pin(sp, "s1", "a3", T);
		expect(readState(sp, T + 1).sticky.s1).toEqual({ id: "a3", at: T });
		expect(readState(sp, T + 8 * 86_400_000).sticky.s1).toBeUndefined();

		writeFileSync(sp, "{broken");
		expect(readState(sp, T)).toEqual({ cooldowns: {}, sticky: {} });
	});

	it("refuses active locks and takes over stale locks", () => {
		writeFileSync(`${sp}.lock`, "");
		expect(() => markCooldown(sp, "x", T + 1, T)).toThrow(/held by another process/);

		const stale = new Date(Date.now() - 60_000);
		utimesSync(`${sp}.lock`, stale, stale);
		markCooldown(sp, "x", T + 1, T);
		expect(readState(sp, T).cooldowns.x).toBe(T + 1);
	}, 15_000);

	it("keeps all 600 cooldowns written concurrently by two processes (AC10)", async () => {
		const stateModuleUrl = pathToFileURL(resolve(import.meta.dirname, "../../src/extensions/accounts/state.ts")).href;
		const worker = join(dir, "worker.mts");
		writeFileSync(
			worker,
			`import { markCooldown } from ${JSON.stringify(stateModuleUrl)};\n` +
				`while (Date.now() < Number(process.argv[4]));\n` +
				`for (let i = 0; i < 300; i++) markCooldown(process.argv[2], process.argv[3] + i, ${T} + 9e6, ${T});\n`,
		);

		const startAt = Date.now() + 800;
		const spawnWorker = (prefix: string) =>
			new Promise<{ code: number; stderr: string }>((done) => {
				let stderr = "";
				const child = spawn(process.execPath, [
					"--experimental-strip-types",
					"--no-warnings",
					worker,
					sp,
					prefix,
					String(startAt),
				]);
				child.stderr.on("data", (chunk: Buffer) => {
					stderr += chunk.toString();
				});
				child.on("exit", (code) => done({ code: code ?? 1, stderr }));
			});

		const results = await Promise.all([spawnWorker("p"), spawnWorker("q")]);
		expect(results.map((r) => r.code)).toEqual([0, 0]);

		const merged = readState(sp, T).cooldowns;
		expect(Object.keys(merged).filter((k) => /^[pq]\d+$/.test(k))).toHaveLength(600);
	}, 30_000);
});
