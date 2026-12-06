import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exportFromFile } from "../../../src/core/export-html/index.ts";
import { CURRENT_SESSION_VERSION, type SessionHeader } from "../../../src/core/session/session-manager.ts";
import { initTheme } from "../../../src/modes/interactive/theme/theme.ts";

const templateDir = new URL("../../../src/core/export-html/", import.meta.url);
const readTemplateFile = (path: string) => readFileSync(new URL(path, templateDir), "utf-8");

// #12608
describe("HTML export embedded scripts", () => {
	let tempDir: string;
	let html: string;

	beforeAll(async () => {
		initTheme("dark");
		tempDir = mkdtempSync(join(tmpdir(), "nycode-export-scripts-"));
		const header = {
			type: "session",
			version: CURRENT_SESSION_VERSION,
			id: "embedded-scripts-test",
			timestamp: new Date(0).toISOString(),
			cwd: tempDir,
		} satisfies SessionHeader;
		const sessionPath = join(tempDir, "session.jsonl");
		writeFileSync(sessionPath, `${JSON.stringify(header)}\n`);
		html = readFileSync(await exportFromFile(sessionPath, join(tempDir, "out.html")), "utf8");
	});

	afterAll(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("keeps the dollar sign in the header cost", () => {
		expect(html).toContain("$${totalCost.toFixed(3)}");
	});

	it.each([
		"scripts/01-data-and-tree.js",
		"scripts/02-filters-and-format.js",
		"scripts/03-rendering.js",
		"scripts/04-navigation-and-init.js",
		"vendor/marked.min.js",
		"vendor/marked-cjk-friendly.min.js",
		"vendor/highlight.min.js",
	])("embeds %s unchanged", (path) => {
		expect(html).toContain(readTemplateFile(path));
	});

	// The vendored highlight.js must stay byte-identical to the release it names: a fork-wide rename once turned the
	// Lua/R builtin for the circle constant into another word inside it. Pin: git blob of
	// https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/highlight.min.js (`git hash-object`).
	it("keeps vendor/highlight.min.js identical to highlight.js 11.9.0", () => {
		const bytes = readFileSync(new URL("vendor/highlight.min.js", templateDir));
		const blob = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
		expect(blob).toBe("5d699ae6a4cfc9544a22a9ac394b01db2e5abd4f");
	});
});
