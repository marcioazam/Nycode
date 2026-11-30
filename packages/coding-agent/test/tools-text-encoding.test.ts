import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEditTool } from "../src/core/tools/edit.ts";
import { createReadToolDefinition, type ReadOperations } from "../src/core/tools/read.ts";

// Kimi Code audit finding 01: edit must not rewrite a file it cannot decode losslessly, and read decodes UTF-16.

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "nycode-encoding-"));
});
afterEach(() => {
	rmSync(dir, { recursive: true });
});

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

function utf16be(text: string): Buffer {
	const le = Buffer.from(text, "utf16le");
	for (let i = 0; i + 1 < le.length; i += 2) [le[i], le[i + 1]] = [le[i + 1], le[i]];
	return le;
}

async function readText(path: string, operations?: ReadOperations): Promise<string> {
	const tool = createReadToolDefinition(dir, { operations });
	const result = await tool.execute("call", { path }, undefined, undefined, undefined as never);
	const first = result.content[0];
	if (first.type !== "text") throw new Error("expected text");
	return first.text;
}

describe("edit refuses text that is not valid UTF-8", () => {
	it("leaves a Latin-1 file byte for byte unchanged", async () => {
		const path = join(dir, "app.properties");
		writeFileSync(path, Buffer.from("titulo=ação\nchave=valor\n", "latin1"));
		const before = sha(path);
		const tool = createEditTool(dir);
		await expect(
			tool.execute("e1", { path: "app.properties", edits: [{ oldText: "chave=valor", newText: "chave=novo" }] }),
		).rejects.toThrow(/not valid UTF-8.*edit refused/);
		expect(sha(path)).toBe(before);
	});

	it("names UTF-16 when the file starts with a UTF-16 byte order mark", async () => {
		const path = join(dir, "win.reg");
		writeFileSync(path, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("key=value\n", "utf16le")]));
		const before = sha(path);
		const tool = createEditTool(dir);
		await expect(
			tool.execute("e2", { path: "win.reg", edits: [{ oldText: "value", newText: "other" }] }),
		).rejects.toThrow(/not valid UTF-8 \(UTF-16LE\)/);
		expect(sha(path)).toBe(before);
	});

	it("still edits UTF-8 with a byte order mark and keeps the mark", async () => {
		const path = join(dir, "bom.txt");
		writeFileSync(path, "\uFEFFolá mundo\n", "utf-8");
		const tool = createEditTool(dir);
		await tool.execute("e3", { path: "bom.txt", edits: [{ oldText: "mundo", newText: "gente" }] });
		expect(readFileSync(path, "utf-8")).toBe("\uFEFFolá gente\n");
	});
});

describe("read decodes UTF-16 with a byte order mark", () => {
	const text = "linha um ação\nlinha dois\n";

	it("decodes UTF-16LE and says so", async () => {
		const path = join(dir, "le.txt");
		writeFileSync(path, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]));
		const out = await readText("le.txt");
		expect(out).toContain("[decoded from UTF-16LE]");
		expect(out).toContain("linha um ação\nlinha dois");
		expect(out).not.toContain("\uFEFF");
	});

	it("decodes UTF-16BE and says so", async () => {
		const path = join(dir, "be.txt");
		writeFileSync(path, Buffer.concat([Buffer.from([0xfe, 0xff]), utf16be(text)]));
		const out = await readText("be.txt");
		expect(out).toContain("[decoded from UTF-16BE]");
		expect(out).toContain("linha um ação\nlinha dois");
	});

	it("decodes UTF-16 when the stream splits the mark and characters across chunks", async () => {
		const bytes = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
		const out = await readText("split.txt", {
			access: async () => {},
			readFile: async () => bytes,
			detectImageMimeType: async () => undefined,
			createReadStream: async function* () {
				for (let i = 0; i < bytes.length; i += 3) yield bytes.subarray(i, i + 3);
			},
		});
		expect(out).toContain("[decoded from UTF-16LE]");
		expect(out).toContain("linha um ação\nlinha dois");
	});

	it("decodes UTF-16 on the whole-file path too", async () => {
		const bytes = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
		const out = await readText("buffer.txt", {
			access: async () => {},
			readFile: async () => bytes,
			detectImageMimeType: async () => undefined,
		});
		expect(out).toContain("[decoded from UTF-16LE]");
		expect(out).toContain("linha um ação\nlinha dois");
	});

	it("leaves UTF-8 output unchanged", async () => {
		writeFileSync(join(dir, "plain.txt"), "só texto\n", "utf-8");
		expect(await readText("plain.txt")).toBe("só texto\n");
	});
});
