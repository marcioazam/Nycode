import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { WebCacheStore } from "../../src/extensions/web/cache-store.ts";

describe("WebCacheStore hardening, pagination, TTL, and eviction", () => {
	const roots: string[] = [];
	const savedTtl = process.env.CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS;

	afterEach(() => {
		if (savedTtl === undefined) delete process.env.CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS;
		else process.env.CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS = savedTtl;
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	function createCacheDir(): string {
		const root = mkdtempSync(join(tmpdir(), "nycode-web-cache-"));
		roots.push(root);
		return join(root, "cache", "web");
	}

	it.skipIf(process.platform === "win32")("creates cache dir with 0o700 and cache files with 0o600", () => {
		const cacheDir = createCacheDir();
		const store = new WebCacheStore({ cacheDir });
		const url = "https://docs.example.com/spec";
		store.write(url, "Hello hardened cache", "text/markdown", 1_000);

		expect(statSync(cacheDir).mode & 0o777).toBe(0o700);
		expect(statSync(store.entryPath(url)).mode & 0o777).toBe(0o600);
		expect(store.readFull(url, 2_000)).toBe("Hello hardened cache");
	});

	it.skipIf(process.platform === "win32")(
		"refuses symlink cache directories and symlink cache entries fail-closed",
		() => {
			const root = mkdtempSync(join(tmpdir(), "nycode-web-cache-link-"));
			roots.push(root);
			const realDir = join(root, "real");
			mkdirSync(realDir, { mode: 0o700 });
			const linkDir = join(root, "symlink-dir");
			symlinkSync(realDir, linkDir);

			const symlinkDirStore = new WebCacheStore({ cacheDir: linkDir });
			expect(() => symlinkDirStore.write("https://example.com/a", "body", "text/plain")).toThrow(/symlink/);
			expect(() => symlinkDirStore.read("https://example.com/a")).toThrow(/symlink/);

			// Planted symlink at an individual cache entry path must fail closed on both read and write.
			const store = new WebCacheStore({ cacheDir: realDir });
			const secretFile = join(root, "secret.txt");
			writeFileSync(
				secretFile,
				'{"version":1,"url":"https://example.com/b","storedAt":1,"expiresAt":9999999999999,"contentType":"text/plain","text":"stolen"}',
			);
			symlinkSync(secretFile, store.entryPath("https://example.com/b"));

			expect(() => store.read("https://example.com/b")).toThrow(/symlink|ELOOP/);
			expect(() => store.write("https://example.com/b", "new", "text/plain")).toThrow(/non-regular|symlink/);
		},
	);

	it("supports offset, limit, and case-insensitive find pagination over long cached bodies", () => {
		const cacheDir = createCacheDir();
		const store = new WebCacheStore({ cacheDir });
		const url = "https://docs.example.com/long";
		const body = [
			"Section 0: Introduction to the document.",
			"A".repeat(200),
			"Section 2: Special Marker Alpha appears right here in the middle.",
			"B".repeat(200),
			"Section 3: Ending notes.",
		].join("\n");

		store.write(url, body, "text/markdown", 10_000);

		const page1 = store.read(url, { offset: 0, limit: 100 }, 10_500);
		expect(page1.kind).toBe("hit");
		if (page1.kind === "hit") {
			expect(page1.slice.length).toBe(100);
			expect(page1.totalChars).toBe(body.length);
			expect(page1.nextOffset).toBe(100);
		}

		const page2 = store.read(url, { offset: 100, limit: 1000 }, 10_500);
		expect(page2.kind).toBe("hit");
		if (page2.kind === "hit") {
			expect(page2.nextOffset).toBeUndefined();
			expect(page2.slice).toContain("Section 3: Ending notes.");
		}

		const found = store.read(url, { find: "special marker alpha", limit: 80 }, 10_500);
		expect(found.kind).toBe("hit");
		if (found.kind === "hit") {
			expect(found.findMatched).toBe(true);
			expect(found.slice).toContain("Special Marker Alpha");
		}

		const missing = store.read(url, { find: "does-not-exist", limit: 80 }, 10_500);
		expect(missing.kind).toBe("hit");
		if (missing.kind === "hit") {
			expect(missing.findMatched).toBe(false);
			expect(missing.slice).toBe("");
		}
	});

	it("honors CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS and evicts by entry count and byte caps", () => {
		const cacheDir = createCacheDir();
		process.env.CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS = "5000";
		const ttlStore = new WebCacheStore({ cacheDir });
		ttlStore.write("https://example.com/ttl", "short lived", "text/plain", 1_000);
		expect(ttlStore.read("https://example.com/ttl", {}, 5_999).kind).toBe("hit");
		expect(ttlStore.read("https://example.com/ttl", {}, 6_001)).toEqual({ kind: "miss" });

		// Entry count cap eviction (oldest first).
		const countDir = createCacheDir();
		const countStore = new WebCacheStore({ cacheDir: countDir, ttlMs: 60_000, maxEntries: 2, maxBytes: 1024 * 1024 });
		countStore.write("https://example.com/1", "one", "text/plain", 1_000);
		countStore.write("https://example.com/2", "two", "text/plain", 2_000);
		countStore.write("https://example.com/3", "three", "text/plain", 3_000);

		expect(readdirSync(countDir).filter((f) => f.endsWith(".json"))).toHaveLength(2);
		expect(countStore.read("https://example.com/1", {}, 3_500)).toEqual({ kind: "miss" });
		expect(countStore.read("https://example.com/2", {}, 3_500).kind).toBe("hit");
		expect(countStore.read("https://example.com/3", {}, 3_500).kind).toBe("hit");

		// Byte cap eviction (oldest first).
		const byteDir = createCacheDir();
		const byteStore = new WebCacheStore({ cacheDir: byteDir, ttlMs: 60_000, maxEntries: 100, maxBytes: 700 });
		byteStore.write("https://example.com/a", "x".repeat(350), "text/plain", 1_000);
		byteStore.write("https://example.com/b", "y".repeat(350), "text/plain", 2_000);
		expect(byteStore.read("https://example.com/a", {}, 2_500)).toEqual({ kind: "miss" });
		expect(byteStore.read("https://example.com/b", {}, 2_500).kind).toBe("hit");
	});
});
