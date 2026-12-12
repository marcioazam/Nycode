import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createFindTool } from "../../../../../src/core/tools/search/find.ts";
import { createGrepTool } from "../../../../../src/core/tools/search/grep.ts";

// L2-05: a tool that fails keeps only the last 64 KiB of the child's stderr, so a noisy child cannot grow memory.

const fake = vi.hoisted(() => ({ rg: "", fd: "" }));
vi.mock("../../../../../src/management-http/tools-manager.ts", () => ({
	ensureTool: async (tool: "rg" | "fd") => fake[tool],
}));

const dir = mkdtempSync(join(tmpdir(), "nycode-stderr-tail-"));
afterAll(() => rmSync(dir, { recursive: true }));

const TAIL_BYTES = 64 * 1024;

function script(name: string, body: string): string {
	const path = join(dir, name);
	writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
	chmodSync(path, 0o755);
	return path;
}

// 3 MiB of "x" lines, then a last line that only the tail can hold.
const NOISY = `head -c 3000000 /dev/zero | tr '\\0' 'x' >&2\necho >&2\necho "the-last-line" >&2\nexit 2`;

describe("stderr of the search children", () => {
	it("grep reports the tail of a huge stderr, not its head", async () => {
		fake.rg = script("rg-noisy.sh", NOISY);
		const error = await createGrepTool(dir)
			.execute("t1", { pattern: "needle" })
			.then(
				() => new Error("did not reject"),
				(e: unknown) => e as Error,
			);
		expect(error.message.endsWith("the-last-line")).toBe(true);
		expect(error.message.length).toBeLessThanOrEqual(TAIL_BYTES);
	});

	it("find reports the tail of a huge stderr, not its head", async () => {
		fake.fd = script("fd-noisy.sh", NOISY.replace("exit 2", "exit 1"));
		const error = await createFindTool(dir)
			.execute("t2", { pattern: "*.ts" })
			.then(
				() => new Error("did not reject"),
				(e: unknown) => e as Error,
			);
		expect(error.message.endsWith("the-last-line")).toBe(true);
		expect(error.message.length).toBeLessThanOrEqual(TAIL_BYTES);
	});
});
