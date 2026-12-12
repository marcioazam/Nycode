import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	bugReportFiles,
	collectBugReportDiagnostics,
	collectBugReportMetadata,
	redactJsonValue,
	redactSessionJsonl,
} from "../../../src/core/bug-report/bug-report.ts";
import { type CrashRecord, recordCrash } from "../../../src/core/bug-report/crash-log.ts";
import type { ModelRuntime } from "../../../src/core/models/model-runtime.ts";
import { SessionManager } from "../../../src/core/session/session-manager.ts";
import { redactSecretsText } from "../../../src/text/redact-secrets.ts";

// Fake secrets are assembled at runtime so the repository's leak scanners never see a literal credential.
const fake = (...parts: string[]) => parts.join("");
const OPENAI_SAMPLE = fake("sk-", "proj", "A1b2C3d4E5f6G7h8I9j0K1l2");
const ANTHROPIC_SAMPLE = fake("sk-", "ant-", "x".repeat(24));
const AWS_SAMPLE = fake("AKIA", "ABCDEFGHIJKLMNOP");
const GITHUB_SAMPLE = fake("gh", "p_", "abcdefghijklmnopqrstuvwxyz0123");
const BEARER_SAMPLE = fake("abcdefghij", "0123456789", "XYZ");
const JWT_SAMPLE = fake("eyJ", "hbGciOiJIUzI1", ".", "eyJzdWIiOiIxMjM0", ".", "c2lnbmF0dXJl");

describe("redactSecretsText", () => {
	it("redacts bearer tokens, provider keys, cloud keys, JWTs, URL userinfo and key=value secrets", () => {
		const text = [
			`Authorization: Bearer ${BEARER_SAMPLE}`,
			`openai ${OPENAI_SAMPLE} anthropic ${ANTHROPIC_SAMPLE}`,
			`aws ${AWS_SAMPLE} gh ${GITHUB_SAMPLE} jwt ${JWT_SAMPLE}`,
			`proxy ${fake("https://", "me:", "hunter22", "@proxy.example/")}`,
			`api_key=${fake("s3cr3t", "value")} password: "${fake("hunter", "2222")}"`,
		].join("\n");
		const out = redactSecretsText(text);
		for (const secret of [
			BEARER_SAMPLE,
			OPENAI_SAMPLE,
			ANTHROPIC_SAMPLE,
			AWS_SAMPLE,
			GITHUB_SAMPLE,
			JWT_SAMPLE,
			"hunter22",
			"s3cr3tvalue",
		]) {
			expect(out).not.toContain(secret);
		}
		expect(out).toContain("Bearer <redacted>");
		expect(out).toContain("https://<redacted>@proxy.example/");
		expect(out).toContain('password: "<redacted>"');
		expect(redactSecretsText(out)).toBe(out);
	});

	it("keeps ordinary text, short values and token counts", () => {
		const text = "token count 16384, maxTokens: 8000, sk-short, Bearer abc, model=gpt";
		expect(redactSecretsText(text)).toBe(text);
	});

	// Review finding of the 2026-12-10 observability change: a JSON document in a message or tool result.
	it("redacts the JSON form of a secret-named key, its value quoted", () => {
		const text = `{"password": "${fake("hunter", "2secret")}", 'token':'${fake("abcd", "efghij")}', "tokens": 123456789}`;
		const out = redactSecretsText(text);
		expect(out).toBe(`{"password": "<redacted>", 'token':'<redacted>', "tokens": 123456789}`);
		expect(redactSecretsText(out)).toBe(out);
	});

	it("redacts a JSON secret value that has spaces, is short or sits under a prefixed key, up to its closing quote", () => {
		const text = `{"password":"correct horse battery","secret":"abc","access_token":"two words","user":"bob smith"}`;
		const out = redactSecretsText(text);
		expect(out).toBe(
			`{"password":"<redacted>","secret":"<redacted>","access_token":"<redacted>","user":"bob smith"}`,
		);
		expect(redactSecretsText(out)).toBe(out);
	});

	it("redacts the JSON form escaped inside a string, keeping the structure", () => {
		// The JSON text `{"api_key":"ab cd","note":"x \"y\" z"}` embedded in a JSON string.
		const inner = `{"api_key":"ab cd","password":"p q \\"r\\" s","note":"keep"}`;
		const text = JSON.stringify(inner);
		const out = redactSecretsText(text);
		expect(out).not.toMatch(/ab cd|p q|r\\/);
		expect(out).toContain(String.raw`\"note\":\"keep\"`);
		expect(JSON.parse(JSON.parse(out) as string)).toEqual({
			api_key: "<redacted>",
			password: "<redacted>",
			note: "keep",
		});
		expect(redactSecretsText(out)).toBe(out);
	});

	it("stays linear on hostile input", () => {
		const hostile = `${"Bearer ".repeat(20_000)}${"https://a:".repeat(20_000)}${"token= ".repeat(20_000)}${'{\\"password\\":\\"'.repeat(20_000)}${'{"secret":"'.repeat(20_000)}`;
		const start = performance.now();
		redactSecretsText(hostile);
		expect(performance.now() - start).toBeLessThan(1_000);
	});
});

describe("crash log redaction", () => {
	let dir: string | undefined;
	afterEach(() => {
		if (dir) rmSync(dir, { recursive: true, force: true });
		dir = undefined;
	});

	it("redacts secrets in the persisted message and stack", () => {
		dir = mkdtempSync(join(tmpdir(), "nycode-crash-"));
		const path = join(dir, "crashes.json");
		const error = new Error(`request failed with Authorization: Bearer ${BEARER_SAMPLE}`);
		error.stack = `Error: key ${OPENAI_SAMPLE}\n    at fetch (file:///x.js:1:1)`;
		recordCrash({ kind: "fatal_error", error, cwd: "/tmp" }, path);
		const persisted = readFileSync(path, "utf8");
		expect(persisted).not.toContain(BEARER_SAMPLE);
		expect(persisted).not.toContain(OPENAI_SAMPLE);
		expect(persisted).toContain("Bearer <redacted>");
	});
});

describe("crash records in a bug report", () => {
	const record: CrashRecord = {
		timestamp: "2026-12-11T00:00:00.000Z",
		version: "1.0.0",
		kind: "fatal_error",
		message: `GET https://api.example/v1?access_token=${fake("tok", "en123456")}&model=x failed`,
		stack: `Error\n    at https://api.example/cb?code=1&X-Amz-Signature=${fake("dead", "beef01")}`,
		sessionFile: "/home/me/.nycode/sessions/--home-me-secret-project--/s.jsonl",
		cwd: "/home/me/secret-project",
	};

	it("leaves the cwd and the session file out unless the transcript is included", () => {
		const out = collectBugReportDiagnostics(SessionManager.inMemory(), [record], false);
		const text = JSON.stringify(out.crashes);
		expect(text).not.toContain("secret-project");
		expect(out.crashes[0]).not.toHaveProperty("cwd");
		expect(out.crashes[0]).not.toHaveProperty("sessionFile");
		expect(out.crashes[0]?.kind).toBe("fatal_error");
	});

	it("keeps the cwd and the session file when the transcript is included", () => {
		const out = collectBugReportDiagnostics(SessionManager.inMemory(), [record], true);
		expect(out.crashes[0]).toMatchObject({ cwd: record.cwd, sessionFile: record.sessionFile });
	});

	it("redacts secret query parameters in free text of the message and the stack", () => {
		for (const include of [false, true]) {
			const text = JSON.stringify(collectBugReportDiagnostics(SessionManager.inMemory(), [record], include).crashes);
			expect(text).not.toContain("en123456");
			expect(text).not.toContain("beef01");
			expect(text).toContain("model=x");
		}
	});
});

describe("bug report free-text redaction", () => {
	it("redacts secrets inside non-sensitive JSON strings", () => {
		expect(redactJsonValue({ note: `curl -H "Authorization: Bearer ${BEARER_SAMPLE}"` })).toEqual({
			note: 'curl -H "Authorization: Bearer <redacted>"',
		});
	});

	it("redacts the hint and extension errors", () => {
		const metadata = collectBugReportMetadata({
			hint: `it broke after I set ${fake("api_key=", "abcdefgh12345")}`,
			sessionId: "s",
			cwd: "/tmp",
			includeSession: false,
			includeSummary: false,
			messageCount: 0,
			modelRuntime: {} as ModelRuntime,
			thinkingLevel: "off",
			extensions: [],
			extensionErrors: [{ path: "/ext.ts", error: `401 for key ${ANTHROPIC_SAMPLE}` }],
			globalSettings: {},
			projectSettings: {},
		});
		expect(metadata.hint).toBe("it broke after I set api_key=<redacted>");
		expect(metadata.extensionErrors[0]?.error).toBe("401 for key <redacted>");
	});

	// U01-RB-011
	it("redacts secrets from malformed or truncated JSONL lines in session.jsonl", () => {
		const truncatedLine = `{"type":"message","text":"failed with ${OPENAI_SAMPLE} and ${GITHUB_SAMPLE} and ${fake("api_key=", "secret987654321")}`;
		const redacted = redactSessionJsonl(truncatedLine);
		expect(redacted).not.toContain(OPENAI_SAMPLE);
		expect(redacted).not.toContain(GITHUB_SAMPLE);
		expect(redacted).not.toContain("secret987654321");
		expect(redacted).toContain("<redacted>");
	});

	// U01-RB-012
	it("redacts secrets echoed into the LLM-generated summary.md file", () => {
		const metadata = collectBugReportMetadata({
			sessionId: "s",
			cwd: "/tmp",
			includeSession: false,
			includeSummary: true,
			messageCount: 1,
			modelRuntime: {} as ModelRuntime,
			thinkingLevel: "off",
			extensions: [],
			extensionErrors: [],
			globalSettings: {},
			projectSettings: {},
		});
		const files = bugReportFiles({
			metadata,
			diagnostics: collectBugReportDiagnostics(SessionManager.inMemory()),
			summary: `Quoted error: 401 for ${ANTHROPIC_SAMPLE} and ${AWS_SAMPLE}`,
		});
		const summaryFile = files.find((f) => f.name === "summary.md");
		expect(summaryFile).toBeDefined();
		expect(summaryFile?.data).not.toContain(ANTHROPIC_SAMPLE);
		expect(summaryFile?.data).not.toContain(AWS_SAMPLE);
		expect(summaryFile?.data).toContain("<redacted>");
	});
});
