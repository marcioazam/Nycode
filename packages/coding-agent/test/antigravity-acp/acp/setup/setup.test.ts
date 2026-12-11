import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type * as ConnectionLazy from "../../../../src/extensions/antigravity-acp/acp/process/connection.lazy.ts";
import {
	latestManifestRelease,
	readBundledRuntimeManifest,
} from "../../../../src/extensions/antigravity-acp/acp/setup/runtime-manifest.ts";
import {
	ensureAntigravityAcpReady,
	isExpectedRuntimeIdentity,
	repairRuntimeExecutablePermissions,
	updateAntigravityAcpRuntime,
	validateRuntime,
	validateRuntimeArchiveEntries,
} from "../../../../src/extensions/antigravity-acp/acp/setup/setup.ts";
import { must } from "../../must.ts";

// The connection module is the real one unless a test makes its lazy load fail.
const connectionLoad = vi.hoisted(() => ({ fail: false }));
vi.mock("../../../../src/extensions/antigravity-acp/acp/process/connection.lazy.ts", async (importOriginal) => {
	const real = await importOriginal<typeof ConnectionLazy>();
	return {
		loadAntigravityAcpConnection: () =>
			connectionLoad.fail
				? Promise.reject(new Error("connection module unavailable"))
				: real.loadAntigravityAcpConnection(),
	};
});

const directories: string[] = [];
afterEach(() => {
	connectionLoad.fail = false;
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
	for (const directory of directories.splice(0)) {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

describe("external runtime ownership", () => {
	it("refuses explicit updates before any network request", async () => {
		const binary = path.join(temporaryDirectory(), "external-agent");
		fs.writeFileSync(binary, "external", { mode: 0o755 });
		vi.stubEnv("AGY_ACP_BIN", binary);
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		await expect(updateAntigravityAcpRuntime()).rejects.toThrow("externally managed");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(fs.readFileSync(binary, "utf8")).toBe("external");
	});
});

describe("managed runtime archive validation", () => {
	const asset = must(
		latestManifestRelease(readBundledRuntimeManifest()).platforms["linux-x86_64"],
		"linux-x86_64 asset",
	);
	const entries = [
		{ type: "File" as const, path: asset.binaryName, compressionMethod: 8, uncompressedSize: asset.binaryBytes },
		{ type: "File" as const, path: asset.harnessName, compressionMethod: 8, uncompressedSize: asset.harnessBytes },
	];

	it("accepts only the signed executable and harness layout", () => {
		expect(() => validateRuntimeArchiveEntries(entries, asset)).not.toThrow();
	});

	it("rejects extra, traversing, or incorrectly sized members", () => {
		expect(() =>
			validateRuntimeArchiveEntries([...entries, { ...must(entries[0], "first entry"), path: "extra" }], asset),
		).toThrow("unexpected number");
		expect(() =>
			validateRuntimeArchiveEntries(
				[{ ...must(entries[0], "first entry"), path: "../agy_acp_server.par" }, must(entries[1], "second entry")],
				asset,
			),
		).toThrow("unexpected, unsafe");
		expect(() =>
			validateRuntimeArchiveEntries(
				[{ ...must(entries[0], "first entry"), uncompressedSize: 1 }, must(entries[1], "second entry")],
				asset,
			),
		).toThrow("unexpected, unsafe");
	});
});

describe("managed runtime process validation", () => {
	it("accepts Google's prefixed release version", () => {
		expect(
			isExpectedRuntimeIdentity(
				{
					protocolVersion: 1,
					agentInfo: { name: "antigravity-acp", version: "agy_acp_server_1.1.1" },
				},
				"1.1.1",
			),
		).toBe(true);
	});

	it("also accepts a bare semver but rejects other identities", () => {
		expect(
			isExpectedRuntimeIdentity(
				{ protocolVersion: 1, agentInfo: { name: "antigravity-acp", version: "1.1.1" } },
				"1.1.1",
			),
		).toBe(true);
		expect(
			isExpectedRuntimeIdentity(
				{ protocolVersion: 1, agentInfo: { name: "antigravity-acp", version: "agy_acp_server_1.1.2" } },
				"1.1.1",
			),
		).toBe(false);
		expect(
			isExpectedRuntimeIdentity(
				{ protocolVersion: 1, agentInfo: { name: "other-agent", version: "agy_acp_server_1.1.1" } },
				"1.1.1",
			),
		).toBe(false);
	});
});

describe("managed runtime validation home", () => {
	it("creates no validation home when the ACP connection module fails to load", async () => {
		const tmp = temporaryDirectory();
		const runtime = temporaryDirectory();
		const asset = must(
			latestManifestRelease(readBundledRuntimeManifest()).platforms["linux-x86_64"],
			"linux-x86_64 asset",
		);
		connectionLoad.fail = true;
		vi.stubEnv("TMPDIR", tmp);
		await expect(validateRuntime(runtime, { ...asset, version: "1.0.0", platform: "linux-x86_64" })).rejects.toThrow(
			"connection module unavailable",
		);
		expect(fs.readdirSync(tmp)).toEqual([]);
	});
});

describe("managed runtime executable permissions", () => {
	it("repairs the server and local harness after zip extraction", () => {
		const directory = temporaryDirectory();
		for (const name of ["agy_acp_server.par", "localharness_external"]) {
			fs.writeFileSync(path.join(directory, name), name, { mode: 0o644 });
		}

		expect(repairRuntimeExecutablePermissions(directory, "linux")).toEqual([
			"agy_acp_server.par",
			"localharness_external",
		]);
		for (const name of ["agy_acp_server.par", "localharness_external"]) {
			expect(fs.statSync(path.join(directory, name)).mode & 0o111).toBe(0o111);
		}
		expect(repairRuntimeExecutablePermissions(directory, "linux")).toEqual([]);
	});

	it("does not chmod payloads on Windows", () => {
		const directory = temporaryDirectory();
		const helper = path.join(directory, "localharness_external");
		fs.writeFileSync(helper, "helper", { mode: 0o644 });

		expect(repairRuntimeExecutablePermissions(directory, "win32")).toEqual([]);
		expect(fs.statSync(helper).mode & 0o111).toBe(0);
	});

	it("rejects a missing managed runtime payload", () => {
		const directory = temporaryDirectory();
		expect(() => repairRuntimeExecutablePermissions(directory, "linux")).toThrow(
			"Managed ACP runtime payload is missing: agy_acp_server.par",
		);
	});

	it("rejects a managed helper that is not a regular file", () => {
		const directory = temporaryDirectory();
		fs.writeFileSync(path.join(directory, "agy_acp_server.par"), "server", { mode: 0o755 });
		fs.mkdirSync(path.join(directory, "localharness_external"));
		expect(() => repairRuntimeExecutablePermissions(directory, "linux")).toThrow(
			"Managed ACP runtime payload is not a regular file",
		);
	});
});

describe("default auth profile", () => {
	it("seeds the Pi-owned profile and leaves GEMINI_HOME alone", async () => {
		const agentDir = temporaryDirectory();
		const sharedHome = temporaryDirectory();
		const sharedDirectory = path.join(sharedHome, "antigravity-acp");
		fs.mkdirSync(sharedDirectory);
		const sharedSettings = path.join(sharedDirectory, "settings.json");
		fs.writeFileSync(sharedSettings, '{"other-client":true}');
		const binary = path.join(temporaryDirectory(), "external-agent");
		fs.writeFileSync(binary, "external", { mode: 0o755 });
		vi.stubEnv("AGY_ACP_BIN", binary);
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
		vi.stubEnv("GEMINI_HOME", sharedHome);
		vi.stubEnv("GEMINI_API_KEY", "");
		await ensureAntigravityAcpReady();
		const settings = path.join(agentDir, "antigravity-acp-provider", "gemini", "antigravity-acp", "settings.json");
		expect(JSON.parse(fs.readFileSync(settings, "utf8"))).toMatchObject({ auth: { type: "oauth-personal" } });
		expect(fs.readFileSync(sharedSettings, "utf8")).toBe('{"other-client":true}');
	});

	it("records an API key in the scoped profile", async () => {
		const agentDir = temporaryDirectory();
		const binary = path.join(temporaryDirectory(), "external-agent");
		fs.writeFileSync(binary, "external", { mode: 0o755 });
		vi.stubEnv("AGY_ACP_BIN", binary);
		vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
		vi.stubEnv("GEMINI_API_KEY", "scoped-key");
		await ensureAntigravityAcpReady();
		const settings = path.join(agentDir, "antigravity-acp-provider", "gemini", "antigravity-acp", "settings.json");
		expect(JSON.parse(fs.readFileSync(settings, "utf8"))).toMatchObject({ auth: { type: "gemini-api-key" } });
	});
});

function temporaryDirectory(): string {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "antigravity-setup-"));
	directories.push(directory);
	return directory;
}
