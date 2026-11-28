import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT_PATH = resolve(fileURLToPath(new URL("./cost.ts", import.meta.url)));

function encodeSessionDir(dir: string): string {
	const normalized = dir.startsWith("/") ? dir.slice(1) : dir;
	return `--${normalized.replace(/\//g, "-")}--`;
}

function toFileTimestamp(date: Date): string {
	return date.toISOString().replace(/T(\d{2}):(\d{2}):(\d{2})\.(\d{3})Z$/, "T$1-$2-$3-$4Z");
}

function daysAgo(n: number): Date {
	const d = new Date();
	d.setDate(d.getDate() - n);
	return d;
}

function runCost(projectDir: string, days: number, fakeHome: string): { status: number | null; stdout: string; stderr: string } {
	const result = spawnSync(process.execPath, [SCRIPT_PATH, "-d", projectDir, "-n", String(days)], {
		encoding: "utf8",
		env: {
			PATH: process.env.PATH,
			HOME: fakeHome,
		},
	});
	return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test("filters by entry timestamp rather than session filename creation date (S09R1-001)", () => {
	const dir = mkdtempSync(join(tmpdir(), "nycode-cost-period-"));
	try {
		const fakeHome = join(dir, "fake-home");
		const projectDir = join(dir, "project");
		const sessionsDir = join(fakeHome, ".nycode", "agent", "sessions", encodeSessionDir(projectDir));
		mkdirSync(sessionsDir, { recursive: true });
		mkdirSync(projectDir, { recursive: true });

		const now = new Date();
		const recentDay = now.toISOString().split("T")[0];
		const oldEntryDate = daysAgo(25);
		const oldEntryDay = oldEntryDate.toISOString().split("T")[0];
		const oldFileDate = daysAgo(16);

		// Session created 16 days ago (before 5-day cutoff) with a recent assistant entry today.
		const resumedSession = {
			type: "message",
			id: "m1",
			parentId: null,
			timestamp: now.toISOString(),
			message: {
				role: "assistant",
				provider: "anthropic",
				usage: { cost: { input: 0.5, output: 0.5, cacheRead: 0.1, cacheWrite: 0.15, total: 1.25 } },
			},
		};
		writeFileSync(
			join(sessionsDir, `${toFileTimestamp(oldFileDate)}_resumed.jsonl`),
			`${JSON.stringify(resumedSession)}\n`,
			"utf8",
		);

		// Session created today (inside 5-day cutoff) with a backdated entry from 25 days ago.
		const backdatedSession = {
			type: "message",
			id: "m2",
			parentId: null,
			timestamp: oldEntryDate.toISOString(),
			message: {
				role: "assistant",
				provider: "openai",
				usage: { cost: { input: 1.0, output: 1.5, cacheRead: 0, cacheWrite: 0, total: 2.5 } },
			},
		};
		writeFileSync(
			join(sessionsDir, `${toFileTimestamp(now)}_backdated.jsonl`),
			`${JSON.stringify(backdatedSession)}\n`,
			"utf8",
		);

		const run = runCost(projectDir, 5, fakeHome);
		assert.equal(run.status, 0, `cost.ts failed: ${run.stderr}`);
		assert.equal(run.stdout.includes(recentDay), true, `expected recent day ${recentDay} in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes("anthropic"), true, `expected anthropic in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes("$  1.2500"), true, `expected $1.2500 total in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes(oldEntryDay), false, `stale day ${oldEntryDay} must be excluded:\n${run.stdout}`);
		assert.equal(run.stdout.includes("openai"), false, `stale openai entry must be excluded:\n${run.stdout}`);
		assert.equal(run.stdout.includes("2.5000"), false, `stale $2.5000 cost must be excluded:\n${run.stdout}`);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("includes cost persisted in type=usage cache_warm entries (S09R1-003)", () => {
	const dir = mkdtempSync(join(tmpdir(), "nycode-cost-usage-"));
	try {
		const fakeHome = join(dir, "fake-home");
		const projectDir = join(dir, "project");
		const sessionsDir = join(fakeHome, ".nycode", "agent", "sessions", encodeSessionDir(projectDir));
		mkdirSync(sessionsDir, { recursive: true });
		mkdirSync(projectDir, { recursive: true });

		const now = new Date();
		const usageOnlyEntry = {
			type: "usage",
			id: "u1",
			parentId: null,
			timestamp: now.toISOString(),
			kind: "cache_warm",
			provider: "anthropic",
			model: "claude-sonnet-4-5",
			usage: {
				input: 100,
				output: 10,
				cacheRead: 0,
				cacheWrite: 5000,
				totalTokens: 5110,
				cost: { input: 0.25, output: 0.05, cacheRead: 0, cacheWrite: 2.7, total: 3.0 },
			},
		};
		writeFileSync(
			join(sessionsDir, `${toFileTimestamp(now)}_warmonly.jsonl`),
			`${JSON.stringify(usageOnlyEntry)}\n`,
			"utf8",
		);

		const run = runCost(projectDir, 5, fakeHome);
		assert.equal(run.status, 0, `cost.ts failed: ${run.stderr}`);
		assert.equal(run.stdout.includes("No sessions found"), false, `usage-only session must not be empty:\n${run.stdout}`);
		assert.equal(run.stdout.includes("anthropic"), true, `expected anthropic in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes("$  3.0000"), true, `expected $3.0000 total in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes("1 reqs"), true, `expected 1 req in output:\n${run.stdout}`);
		assert.equal(run.stdout.includes("cache: $2.7000"), true, `expected cache cost $2.7000 in output:\n${run.stdout}`);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("sums message and usage entries within period without duplicating or including stale usage (S09R1-001, S09R1-003)", () => {
	const dir = mkdtempSync(join(tmpdir(), "nycode-cost-mixed-"));
	try {
		const fakeHome = join(dir, "fake-home");
		const projectDir = join(dir, "project");
		const sessionsDir = join(fakeHome, ".nycode", "agent", "sessions", encodeSessionDir(projectDir));
		mkdirSync(sessionsDir, { recursive: true });
		mkdirSync(projectDir, { recursive: true });

		const now = new Date();
		const oldFileDate = daysAgo(16);
		const oldEntryDate = daysAgo(25);
		const entries = [
			{
				type: "usage",
				id: "u-old",
				parentId: null,
				timestamp: oldEntryDate.toISOString(),
				kind: "cache_warm",
				provider: "anthropic",
				model: "claude-sonnet-4-5",
				usage: { cost: { input: 1.0, output: 0, cacheRead: 0, cacheWrite: 8.0, total: 9.0 } },
			},
			{
				type: "message",
				id: "m1",
				parentId: "u-old",
				timestamp: now.toISOString(),
				message: {
					role: "assistant",
					provider: "anthropic",
					usage: { cost: { input: 1.0, output: 0.5, cacheRead: 0, cacheWrite: 0, total: 1.5 } },
				},
			},
			{
				type: "usage",
				id: "u-new",
				parentId: "m1",
				timestamp: now.toISOString(),
				kind: "cache_warm",
				provider: "anthropic",
				model: "claude-sonnet-4-5",
				usage: { cost: { input: 0.1, output: 0.05, cacheRead: 0, cacheWrite: 0.6, total: 0.75 } },
			},
		];
		writeFileSync(
			join(sessionsDir, `${toFileTimestamp(oldFileDate)}_mixed.jsonl`),
			`${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`,
			"utf8",
		);

		const run = runCost(projectDir, 5, fakeHome);
		assert.equal(run.status, 0, `cost.ts failed: ${run.stderr}`);
		assert.equal(run.stdout.includes("$  2.2500"), true, `expected $2.2500 combined total:\n${run.stdout}`);
		assert.equal(run.stdout.includes("2 reqs"), true, `expected 2 reqs (1 message + 1 usage):\n${run.stdout}`);
		assert.equal(run.stdout.includes("9.0000"), false, `stale usage entry must be excluded:\n${run.stdout}`);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
