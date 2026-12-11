import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchArchivePlugin } from "../../../src/core/plugins/marketplace.ts";
import { computeSha256, createZipBuffer } from "../../../src/core/plugins/zip-extract.ts";

const MIB = 1024 * 1024;
const zip = createZipBuffer([{ path: "index.js", data: "export default function () {}\n" }]);
const sha256 = computeSha256(zip);
const tempDirs: string[] = [];

function makeTempDir(): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-mkt-fetch-"));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function archive(url: string) {
	return { kind: "archive", url, sha256 } as const;
}

function redirect(location: string): Response {
	return new Response(null, { status: 302, headers: { location } });
}

describe("archive plugin download", () => {
	it("passes an abort signal and never lets fetch follow redirects by itself", async () => {
		const fetchImpl = vi.fn(
			async (_url: string | URL | Request, _init?: RequestInit) => new Response(new Uint8Array(zip)),
		);

		await fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl });

		const init = fetchImpl.mock.calls[0]?.[1];
		expect(init?.redirect).toBe("manual");
		expect(init?.signal).toBeInstanceOf(AbortSignal);
		expect(init?.signal?.aborted).toBe(false);
	});

	it("follows an https redirect and refuses one to http", async () => {
		const ok = vi.fn(async (url: string | URL | Request) =>
			String(url) === "https://example.test/a.zip" ? redirect("/b.zip") : new Response(new Uint8Array(zip)),
		);
		await fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl: ok });
		expect(ok.mock.calls.map(([url]) => String(url))).toEqual([
			"https://example.test/a.zip",
			"https://example.test/b.zip",
		]);

		const downgrade = vi.fn(async () => redirect("http://example.test/b.zip"));
		await expect(
			fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl: downgrade }),
		).rejects.toThrow(/non-https/);
		expect(downgrade).toHaveBeenCalledTimes(1);
	});

	it("stops redirect loops", async () => {
		const loop = vi.fn(async () => redirect("https://example.test/again.zip"));
		await expect(
			fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl: loop }),
		).rejects.toThrow(/too many redirects/i);
		expect(loop.mock.calls.length).toBeLessThanOrEqual(21);
	});

	it("refuses a body that announces more than 64 MiB without reading it", async () => {
		const fetchImpl = vi.fn(
			async () => new Response(new Uint8Array(1), { headers: { "content-length": String(64 * MIB + 1) } }),
		);
		await expect(
			fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl }),
		).rejects.toThrow(/64 MiB/);
	});

	it("stops reading a body past 64 MiB when it does not announce its size", async () => {
		const chunk = new Uint8Array(MIB);
		let pulled = 0;
		const stream = new ReadableStream<Uint8Array>({
			pull(controller) {
				pulled++;
				controller.enqueue(chunk);
			},
		});
		const fetchImpl = vi.fn(async () => new Response(stream));

		await expect(
			fetchArchivePlugin(archive("https://example.test/a.zip"), makeTempDir(), { fetchImpl }),
		).rejects.toThrow(/64 MiB/);
		// An unbounded read would never return: the stream has no end.
		expect(pulled).toBeLessThan(100);
	});
});

describe("local archive plugin source", () => {
	function marketplace(): { root: string; outside: string } {
		const base = makeTempDir();
		const root = path.join(base, "market");
		fs.mkdirSync(root);
		fs.writeFileSync(path.join(root, "inside.zip"), zip);
		fs.writeFileSync(path.join(base, "outside.zip"), zip);
		return { root, outside: path.join(base, "outside.zip") };
	}

	it("reads a regular file inside the marketplace, by relative path or file:// URL", async () => {
		const { root } = marketplace();
		for (const url of ["./inside.zip", pathToFileURL(path.join(root, "inside.zip")).href]) {
			const dest = path.join(makeTempDir(), "out");
			await fetchArchivePlugin(archive(url), dest, { marketplaceRoot: root });
			expect(fs.existsSync(path.join(dest, "index.js"))).toBe(true);
		}
	});

	it.each([
		["a .. path", () => "../outside.zip"],
		["an absolute path", (m: { outside: string }) => m.outside],
		["a file:// URL", (m: { outside: string }) => pathToFileURL(m.outside).href],
	])("refuses %s that leaves the marketplace", async (_name, url) => {
		const m = marketplace();
		await expect(
			fetchArchivePlugin(archive(url(m)), path.join(makeTempDir(), "out"), { marketplaceRoot: m.root }),
		).rejects.toThrow(/outside the marketplace/);
	});

	it("refuses a symlink inside the marketplace that points outside it", async () => {
		const m = marketplace();
		fs.symlinkSync(m.outside, path.join(m.root, "link.zip"));
		await expect(
			fetchArchivePlugin(archive("./link.zip"), path.join(makeTempDir(), "out"), { marketplaceRoot: m.root }),
		).rejects.toThrow(/outside the marketplace/);
	});

	it("refuses a directory and a missing file as not a regular file", async () => {
		const m = marketplace();
		fs.mkdirSync(path.join(m.root, "dir.zip"));
		for (const url of ["./dir.zip", "./missing.zip"]) {
			await expect(
				fetchArchivePlugin(archive(url), path.join(makeTempDir(), "out"), { marketplaceRoot: m.root }),
			).rejects.toThrow(/regular file/);
		}
	});

	it("refuses a local source when there is no marketplace root to confine it", async () => {
		const m = marketplace();
		await expect(
			fetchArchivePlugin(archive(path.join(m.root, "inside.zip")), path.join(makeTempDir(), "out")),
		).rejects.toThrow(/marketplace root/);
	});
});
