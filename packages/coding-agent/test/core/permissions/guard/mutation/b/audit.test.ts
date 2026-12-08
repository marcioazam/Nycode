// Mutation tests for packages/coding-agent/src/core/permissions/guard/audit.ts and guard/fail-open.ts.
import { chmodSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { appendGuardAudit, auditSubject, pruneGuardAudit } from "../../../../../../src/core/permissions/guard/audit.ts";
import { guardFailOpen } from "../../../../../../src/core/permissions/guard/fail-open.ts";

const root = join(tmpdir(), `guard-audit-mutation-${process.pid}`);

beforeEach(() => {
	rmSync(root, { recursive: true, force: true });
	mkdirSync(root, { recursive: true });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const record = {
	ts: "2026-01-01T00:00:00.000Z",
	decision: "ask" as const,
	tool: "Bash",
	ruleIds: [],
	reason: "motivo",
	cwd: "/tmp",
	subject: "ls",
};

describe("auditSubject", () => {
	it("keeps a short clean text as is", () => {
		expect(auditSubject("ls -la")).toBe("ls -la");
	});

	it("redacts secrets before cutting", () => {
		expect(auditSubject("cat AKIA1234567890ABCDEF")).toBe("cat <redacted>");
		expect(auditSubject("sk-abcdefghijklmnopqrstuvwx")).not.toContain("sk-");
	});

	it("cuts at the limit with an ellipsis", () => {
		const long = "x".repeat(2000);
		const out = auditSubject(long);
		expect(out.length).toBe(1025);
		expect(out.endsWith("…")).toBe(true);
		expect(out.startsWith("x".repeat(100))).toBe(true);
	});

	it("keeps a text exactly at the limit", () => {
		const exact = "x".repeat(1024);
		expect(auditSubject(exact)).toBe(exact);
	});
});

describe("appendGuardAudit", () => {
	it("appends one JSON line per record to the day file", () => {
		const dir = join(root, "audit-a");
		const now = new Date("2026-01-10T12:00:00.000Z");
		appendGuardAudit(record, dir, now);
		appendGuardAudit(record, dir, now);
		const lines = readFileSync(join(dir, "2026-01-10.jsonl"), "utf8").trim().split("\n");
		expect(lines.length).toBe(2);
		const parsed = JSON.parse(lines[0] ?? "");
		expect(parsed.tool).toBe("Bash");
		expect(parsed.decision).toBe("ask");
		expect(parsed.subject).toBe("ls");
	});

	it("creates the directory 0700 and the file 0600", () => {
		const dir = join(root, "audit-b", "nested");
		appendGuardAudit(record, dir, new Date("2026-01-10T12:00:00.000Z"));
		expect(statSync(dir).mode & 0o777).toBe(0o700);
		expect(statSync(join(dir, "2026-01-10.jsonl")).mode & 0o777).toBe(0o600);
	});

	it("tightens the mode of a file left loose", () => {
		const dir = join(root, "audit-c");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "2026-01-10.jsonl"), "");
		chmodSync(join(dir, "2026-01-10.jsonl"), 0o644);
		appendGuardAudit(record, dir, new Date("2026-01-10T12:00:00.000Z"));
		expect(statSync(join(dir, "2026-01-10.jsonl")).mode & 0o777).toBe(0o600);
	});

	it("applies the subject redaction to the stored line", () => {
		const dir = join(root, "audit-d");
		appendGuardAudit({ ...record, subject: "cat AKIA1234567890ABCDEF" }, dir, new Date("2026-01-10T12:00:00.000Z"));
		const line = readFileSync(join(dir, "2026-01-10.jsonl"), "utf8");
		expect(line).not.toContain("AKIA");
		expect(line).toContain("<redacted>");
	});

	it("prunes files older than the retention once per day and directory", () => {
		const dir = join(root, "audit-e");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "2025-12-01.jsonl"), "old\n");
		writeFileSync(join(dir, "2026-01-09.jsonl"), "recent\n");
		appendGuardAudit(record, dir, new Date("2026-01-10T12:00:00.000Z"));
		expect(statSync(join(dir, "2026-01-09.jsonl")).isFile()).toBe(true);
		expect(() => statSync(join(dir, "2025-12-01.jsonl"))).toThrow();
	});
});

describe("pruneGuardAudit", () => {
	it("removes day files past the retention and keeps the rest", () => {
		const dir = join(root, "prune-a");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "2025-12-20.jsonl"), "x");
		writeFileSync(join(dir, "2026-01-05.jsonl"), "x");
		writeFileSync(join(dir, "notes.txt"), "x");
		writeFileSync(join(dir, "2026-13-99.jsonl"), "x");
		writeFileSync(join(dir, "random.jsonl"), "x");
		pruneGuardAudit(dir, new Date("2026-01-10T00:00:00.000Z"));
		expect(() => statSync(join(dir, "2025-12-20.jsonl"))).toThrow();
		expect(statSync(join(dir, "2026-01-05.jsonl")).isFile()).toBe(true);
		expect(statSync(join(dir, "notes.txt")).isFile()).toBe(true);
		expect(statSync(join(dir, "random.jsonl")).isFile()).toBe(true);
	});

	it("respects a custom retention", () => {
		const dir = join(root, "prune-b");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "2026-01-08.jsonl"), "x");
		pruneGuardAudit(dir, new Date("2026-01-10T00:00:00.000Z"), 1);
		expect(() => statSync(join(dir, "2026-01-08.jsonl"))).toThrow();
	});

	it("keeps a file exactly at the cutoff boundary", () => {
		const dir = join(root, "prune-c");
		mkdirSync(dir, { recursive: true });
		// cutoff is 2026-01-10 minus 14 days: 2025-12-27 stays, 2025-12-26 goes
		writeFileSync(join(dir, "2025-12-27.jsonl"), "x");
		writeFileSync(join(dir, "2025-12-26.jsonl"), "x");
		pruneGuardAudit(dir, new Date("2026-01-10T00:00:00.000Z"));
		expect(statSync(join(dir, "2025-12-27.jsonl")).isFile()).toBe(true);
		expect(() => statSync(join(dir, "2025-12-26.jsonl"))).toThrow();
	});
});

describe("guardFailOpen", () => {
	it("is false when the variable is not set (the test runner strips NYCODE_* variables)", () => {
		expect(process.env.NYCODE_GUARD_FAIL_OPEN).toBeUndefined();
		expect(guardFailOpen()).toBe(false);
	});
});
