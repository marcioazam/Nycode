import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	ensurePrivateTempDir,
	normalizeMcpInputSchema,
	redactSecrets,
	stripAnsiControl,
	validatePrivateTempDir,
} from "../src/index.ts";

describe("stripAnsiControl and redactSecrets", () => {
	it("strips ANSI escape sequences and C0/C1 control characters while preserving tabs and newlines", () => {
		const raw = "\x1b[31mError\x1b[0m\t\x1b]0;title\x07line1\nline2\r\n\x00\x07\u009b32mok";
		expect(stripAnsiControl(raw)).toBe("Error\tline1\nline2\r\n32mok");
	});

	it("redacts ANSI-obfuscated Bearer and Basic tokens without losing surrounding delimiters", () => {
		expect(redactSecrets("\x1b[31mBearer\x1b[0m tok_123456")).toBe("Bearer [REDACTED]");
		expect(redactSecrets('{"Authorization":"Bearer secret_abc","ok":true}')).toBe(
			'{"Authorization":"Bearer [REDACTED]","ok":true}',
		);
		expect(redactSecrets("Basic dXNlcjpwYXNzMTIz")).toBe("Basic [REDACTED]");
		expect(redactSecrets("Basic setup guide")).toBe("Basic setup guide");
	});

	it("redacts Authorization, Cookie, and Set-Cookie headers while preserving line boundaries", () => {
		const headers = [
			"Authorization: Token raw_secret_value",
			"Cookie: sid=abc123; prefs=dark",
			"Set-Cookie: session=xyz789; HttpOnly; Secure",
			"Content-Type: application/json",
		].join("\n");
		expect(redactSecrets(headers)).toBe(
			[
				"Authorization: [REDACTED]",
				"Cookie: [REDACTED]",
				"Set-Cookie: [REDACTED]",
				"Content-Type: application/json",
			].join("\n"),
		);
	});

	it("redacts sk-, ghp_, AKIA, JWT, PEM blocks, and secret URL query parameters cleanly", () => {
		const jwt = [
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
			"eyJzdWIiOiIxMjM0NTY3ODkwIn0",
			"dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
		].join(".");
		const pem = [
			"-----BEGIN PRIVATE ",
			"KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcw\n-----END PRIVATE ",
			"KEY-----",
		].join("");
		const input = [
			`openai=${["sk-proj-", "1234567890abcdef"].join("")}`,
			`github=${["ghp_", "1234567890abcdef12345678"].join("")}`,
			`aws=${["AKIA", "IOSFODNN7EXAMPLE"].join("")}`,
			`jwt=${jwt}`,
			`url=https://api.example.com/v1?token=sec123&api_key=k456&key=k789&secret=s000&password=p111&page=2#top`,
			pem,
		].join("\n");

		const redacted = redactSecrets(input);
		expect(redacted).not.toContain("1234567890abcdef");
		expect(redacted).not.toContain("ghp_1234567890");
		expect(redacted).not.toContain("AKIAIOSFODNN7EXAMPLE");
		expect(redacted).not.toContain("dozjgNryP4J3");
		expect(redacted).not.toContain("MIIEvQIBADAN");
		expect(redacted).not.toContain("sec123");
		expect(redacted).not.toContain("k456");
		expect(redacted).not.toContain("k789");
		expect(redacted).not.toContain("s000");
		expect(redacted).not.toContain("p111");
		expect(redacted).toContain(
			"url=https://api.example.com/v1?token=[REDACTED]&api_key=[REDACTED]&key=[REDACTED]&secret=[REDACTED]&password=[REDACTED]&page=2#top",
		);
	});
});

describe("validatePrivateTempDir", () => {
	const roots: string[] = [];

	afterEach(() => {
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	function createRoot(): string {
		const dir = mkdtempSync(join(tmpdir(), "nycode-tmp-guard-"));
		roots.push(dir);
		return dir;
	}

	it.skipIf(process.platform === "win32")(
		"accepts a 0o700 directory owned by the current user under sticky /tmp",
		() => {
			const root = createRoot();
			const target = join(root, "private");
			mkdirSync(target, { mode: 0o700 });
			chmodSync(target, 0o700);
			const result = validatePrivateTempDir(target);
			expect(result).toEqual({ kind: "ok", path: target });

			const ensured = ensurePrivateTempDir(join(root, "created-private"));
			expect(ensured.kind).toBe("ok");
		},
	);

	it.skipIf(process.platform === "win32")(
		"rejects symlinks, permissive modes, wrong uid, and unsafe ancestors",
		() => {
			const root = createRoot();
			const privateDir = join(root, "priv");
			mkdirSync(privateDir, { mode: 0o700 });
			chmodSync(privateDir, 0o700);

			const linkDir = join(root, "link");
			symlinkSync(privateDir, linkDir);
			const linkRes = validatePrivateTempDir(linkDir);
			expect(linkRes.kind).toBe("rejected");
			if (linkRes.kind === "rejected") expect(linkRes.reason).toContain("symlink");

			const openDir = join(root, "open");
			mkdirSync(openDir, { mode: 0o755 });
			chmodSync(openDir, 0o755);
			const modeRes = validatePrivateTempDir(openDir);
			expect(modeRes.kind).toBe("rejected");
			if (modeRes.kind === "rejected") expect(modeRes.reason).toContain("0o700");

			const uidRes = validatePrivateTempDir(privateDir, { expectedUid: (process.getuid?.() ?? 1000) + 1 });
			expect(uidRes.kind).toBe("rejected");
			if (uidRes.kind === "rejected") expect(uidRes.reason).toContain("owner uid");

			// Symlink in parent ancestry must be rejected fail-closed.
			const nestedUnderLink = join(linkDir, "child");
			mkdirSync(nestedUnderLink, { mode: 0o700 });
			chmodSync(nestedUnderLink, 0o700);
			const ancestorLinkRes = validatePrivateTempDir(nestedUnderLink);
			expect(ancestorLinkRes.kind).toBe("rejected");
			if (ancestorLinkRes.kind === "rejected") expect(ancestorLinkRes.reason).toContain("symlink");

			// Non-sticky world-writable ancestor must be rejected fail-closed.
			const worldDir = join(root, "world-parent");
			mkdirSync(worldDir, { mode: 0o777 });
			chmodSync(worldDir, 0o777);
			const childUnderWorld = join(worldDir, "child");
			mkdirSync(childUnderWorld, { mode: 0o700 });
			chmodSync(childUnderWorld, 0o700);
			const worldRes = validatePrivateTempDir(childUnderWorld);
			expect(worldRes.kind).toBe("rejected");
			if (worldRes.kind === "rejected") expect(worldRes.reason).toContain("world-writable");

			// Non-directory and relative path fail closed.
			const filePath = join(root, "file.txt");
			writeFileSync(filePath, "x");
			expect(validatePrivateTempDir(filePath).kind).toBe("rejected");
			expect(validatePrivateTempDir("relative/path").kind).toBe("rejected");
		},
	);
});

describe("normalizeMcpInputSchema hardening", () => {
	it("merges allOf branches cleanly without prototype pollution", () => {
		const raw = JSON.parse(`{
			"allOf": [
				{
					"type": "object",
					"properties": {
						"query": { "type": "string" },
						"__proto__": { "type": "string" }
					},
					"required": ["query", "__proto__"]
				},
				{
					"properties": {
						"limit": { "type": "integer" },
						"constructor": { "type": "string" },
						"prototype": { "type": "string" }
					},
					"required": ["query", "limit"],
					"additionalProperties": false
				}
			],
			"__proto__": { "polluted": true }
		}`) as Record<string, unknown>;

		const normalized = normalizeMcpInputSchema(raw);
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
		expect(normalized).toEqual({
			type: "object",
			properties: {
				query: { type: "string" },
				limit: { type: "integer" },
			},
			required: ["query", "limit"],
			additionalProperties: false,
		});
		const props = normalized.properties as Record<string, unknown>;
		expect(Object.hasOwn(props, "__proto__")).toBe(false);
		expect(Object.hasOwn(props, "constructor")).toBe(false);
		expect(Object.hasOwn(props, "prototype")).toBe(false);
	});

	it("normalizes null-first anyOf and oneOf unions recursively so non-null branches come first", () => {
		const normalized = normalizeMcpInputSchema({
			type: "object",
			properties: {
				tag: { anyOf: [{ type: "null" }, { type: "string" }] },
				count: { oneOf: [{ type: "null" }, { type: "integer" }, { type: "string" }] },
				items: {
					type: "array",
					items: { anyOf: [{ type: "null" }, { type: "number" }] },
				},
			},
		});

		expect(normalized).toEqual({
			type: "object",
			properties: {
				tag: { anyOf: [{ type: "string" }, { type: "null" }] },
				count: { oneOf: [{ type: "integer" }, { type: "string" }, { type: "null" }] },
				items: {
					type: "array",
					items: { anyOf: [{ type: "number" }, { type: "null" }] },
				},
			},
		});
	});
});
