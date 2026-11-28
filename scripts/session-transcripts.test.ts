import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT_PATH = resolve(fileURLToPath(new URL("./session-transcripts.ts", import.meta.url)));

function cwdToSessionDir(cwd: string): string {
	const normalized = resolve(cwd).replace(/\//g, "-");
	return `--${normalized.slice(1)}--`;
}

// Match any C0 control char (except \n and \t), DEL, or C1 control char.
const FORBIDDEN_MULTILINE_CONTROLS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/;

test("sanitizes subagent text deltas, tool names/paths, and stderr before printing to terminal", () => {
	const dir = mkdtempSync(join(tmpdir(), "nycode-session-transcripts-"));
	try {
		const fakeHome = join(dir, "home");
		const workDir = join(dir, "work");
		const outputDir = join(dir, "out");
		const binDir = join(dir, "bin");
		mkdirSync(workDir, { recursive: true });
		mkdirSync(binDir, { recursive: true });

		const sessionDir = join(fakeHome, ".nycode", "agent", "sessions", cwdToSessionDir(workDir));
		mkdirSync(sessionDir, { recursive: true });
		const sessionEntry = JSON.stringify({
			type: "message",
			id: "m1",
			parentId: null,
			timestamp: "2026-11-26T00:00:00.000Z",
			message: { role: "user", content: [{ type: "text", text: "analyze this" }] },
		});
		writeFileSync(join(sessionDir, "s1.jsonl"), `${sessionEntry}\n`, "utf8");

		// Fake nycode subagent emitting malicious ANSI/OSC/C1/control sequences in text, tool args, and stderr.
		const fakeNycodePath = join(binDir, "nycode");
		const fakeNycodeScript = [
			`#!${process.execPath}`,
			'const events = [',
			'  { type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "hello \\u001b[2J\\u001b[H\\u001b]52;c;ZGF0YQ==\\u0007\\u009b31mworld\\u0007" } },',
			'  { type: "tool_execution_start", toolName: "read", args: { path: "/tmp/bad\\u001b]0;title\\u0007\\u001b[31m.txt", offset: 1, limit: 10 } },',
			'  { type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "tail\\u001b_APC\\u001b\\\\ok\\u007f" } },',
			'  { type: "turn_end" },',
			'];',
			'for (const ev of events) process.stdout.write(JSON.stringify(ev) + "\\n");',
			'process.stderr.write("err1 \\u001b[2J\\u001b]52;c;abc\\u0007\\u0007\\r\\n\\terr2 \\u009b2K\\rspoof\\n");',
			'process.exit(0);',
		].join("\n");
		writeFileSync(fakeNycodePath, `${fakeNycodeScript}\n`, "utf8");
		chmodSync(fakeNycodePath, 0o755);

		const run = spawnSync(
			process.execPath,
			[SCRIPT_PATH, "--analyze", "--output", outputDir, workDir],
			{
				encoding: "utf8",
				env: {
					PATH: `${binDir}:${dirname(process.execPath)}`,
					HOME: fakeHome,
					TMPDIR: dir,
					NO_COLOR: "1",
					FORCE_COLOR: "0",
				},
			},
		);

		assert.equal(run.status, 0, `session-transcripts failed: ${run.stderr}`);

		// Verify visible text survived while terminal escape sequences and control bytes were stripped.
		assert.equal(FORBIDDEN_MULTILINE_CONTROLS.test(run.stdout), false, `stdout leaked control chars: ${JSON.stringify(run.stdout)}`);
		assert.equal(FORBIDDEN_MULTILINE_CONTROLS.test(run.stderr), false, `stderr leaked control chars: ${JSON.stringify(run.stderr)}`);

		assert.equal(run.stdout.includes("hello world"), true, `expected sanitized text delta in stdout: ${run.stdout}`);
		assert.equal(run.stdout.includes("ZGF0YQ=="), false, "OSC 52 payload must be stripped from stdout");
		assert.equal(run.stdout.includes("title"), false, "OSC 0 title payload must be stripped from tool path");
		assert.equal(run.stdout.includes("[read] /tmp/bad.txt offset=1 limit=10"), true, `expected sanitized read path: ${run.stdout}`);
		assert.equal(run.stdout.includes("tailok"), true, `expected APC-stripped tail text: ${run.stdout}`);

		assert.equal(run.stderr.includes("err1 "), true, `expected sanitized stderr line 1: ${run.stderr}`);
		assert.equal(run.stderr.includes("\n\terr2 spoof\n"), true, `expected preserved newline/tab and stripped CR/CSI in stderr: ${JSON.stringify(run.stderr)}`);
		assert.equal(run.stderr.includes("abc"), false, "OSC 52 payload must be stripped from stderr");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
