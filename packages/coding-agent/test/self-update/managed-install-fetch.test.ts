import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchInstallerArtifact } from "../../src/self-update/managed-install.ts";

afterEach(() => {
	vi.unstubAllGlobals();
});

function stubFetch() {
	const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}"));
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

describe("fetchInstallerArtifact", () => {
	it.each([
		"http://updates.example.test/releases/1.0.0/package.json",
		"ftp://updates.example.test/package.json",
		"file:///etc/passwd",
		"not a url",
	])("refuses %s without sending a request", async (url) => {
		const fetchMock = stubFetch();
		await expect(fetchInstallerArtifact(url, "package.json")).rejects.toThrow(/must be an https URL/);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it.each([
		"https://updates.example.test/releases/1.0.0/package.json",
		"http://127.0.0.1:8080/releases/1.0.0/package.json",
		"http://localhost/releases/1.0.0/package.json",
	])("downloads %s with a timeout signal", async (url) => {
		const fetchMock = stubFetch();
		await expect(fetchInstallerArtifact(url, "package.json")).resolves.toBe("{}");
		expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
	});

	it("does not repeat a refused URL, which may carry credentials, in the error", async () => {
		stubFetch();
		const error = await fetchInstallerArtifact("http://user:secret@host.example.test/x", "package.json").catch(
			(e: Error) => e,
		);
		expect((error as Error).message).not.toContain("secret");
	});
});
