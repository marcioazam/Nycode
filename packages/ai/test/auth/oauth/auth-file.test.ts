import type * as NodeCrypto from "node:crypto";
import {
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAuthFile } from "../../../src/auth/oauth/auth-file.ts";
import type { OAuthCredential } from "../../../src/auth/types.ts";

const FIXED_UUID = vi.hoisted(() => "11111111-2222-4333-8444-555555555555");

vi.mock("node:crypto", async (importOriginal) => ({
	...(await importOriginal<typeof NodeCrypto>()),
	randomUUID: () => FIXED_UUID,
}));

const auth: Record<string, OAuthCredential> = {
	provider: { type: "oauth", access: "access-token", refresh: "refresh-token", expires: 1 },
};

describe("saveAuthFile", () => {
	let dir: string;
	let victim: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "auth-file-"));
		victim = join(dir, "victim.txt");
		writeFileSync(victim, "victim content");
	});

	afterEach(() => {
		rmSync(dir, { recursive: true });
	});

	it("writes a regular owner-only file and never through a symlink at the old pid-named temporary path", () => {
		const file = join(dir, "auth.json");
		symlinkSync(victim, `${file}.${process.pid}.tmp`);

		saveAuthFile(file, auth);

		expect(readFileSync(victim, "utf-8")).toBe("victim content");
		expect(lstatSync(file).isFile()).toBe(true);
		expect(statSync(file).mode & 0o777).toBe(0o600);
		expect(JSON.parse(readFileSync(file, "utf-8"))).toEqual(auth);
	});

	it("fails with EEXIST and leaves a symlink at the temporary path alone", () => {
		const file = join(dir, "auth.json");
		const temporaryFile = `${file}.${FIXED_UUID}.tmp`;
		symlinkSync(victim, temporaryFile);

		expect(() => saveAuthFile(file, auth)).toThrowError(expect.objectContaining({ code: "EEXIST" }));

		expect(readFileSync(victim, "utf-8")).toBe("victim content");
		expect(lstatSync(temporaryFile).isSymbolicLink()).toBe(true);
	});

	it("deletes the temporary file it created when the rename fails", () => {
		mkdirSync(join(dir, "auth.json"));

		expect(() => saveAuthFile(join(dir, "auth.json"), auth)).toThrow();

		expect(readdirSync(dir).filter((name) => name.endsWith(".tmp"))).toEqual([]);
	});
});
