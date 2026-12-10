import type * as ChildProcess from "node:child_process";
import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as Config from "../../src/config.ts";
import { isCredentialFilePath, readFileWithFifoGuard } from "../../src/fs/safe-file-io.ts";

vi.mock("node:child_process", async (importOriginal) => {
	const actual = await importOriginal<typeof ChildProcess>();
	return { ...actual, spawn: vi.fn(actual.spawn) };
});

// Every FIFO read in this file runs as in the Bun binary; Node ignores BUN_BE_BUN, so the reads stay real.
vi.mock("../../src/config.ts", async (importOriginal) => ({
	...(await importOriginal<typeof Config>()),
	isBunBinary: true,
}));

const root = mkdtempSync(join(tmpdir(), "safe-file-io-hardening-"));
const platformDescriptor = Object.getOwnPropertyDescriptor(process, "platform");

beforeEach(() => {
	vi.mocked(spawn).mockClear();
});

afterEach(() => {
	if (platformDescriptor) Object.defineProperty(process, "platform", platformDescriptor);
});

afterAll(() => {
	rmSync(root, { recursive: true, force: true });
});

describe.skipIf(process.platform === "win32")("FIFO reader child", () => {
	// F22-003: a relative FIFO name beginning with "-" reached `node -e <script> <name>` as a node option.
	it("receives an absolute path, which can never start with a dash", async () => {
		const fifo = join(root, "-pipe");
		execFileSync("mkfifo", [fifo]);
		const relativeName = relative(process.cwd(), fifo);
		expect(isAbsolute(relativeName)).toBe(false);

		await expect(readFileWithFifoGuard(relativeName, { fifoTimeoutMs: 100 })).rejects.toThrow(/Timed out/);

		expect(spawn).toHaveBeenCalledTimes(1);
		const spawnArgs = (vi.mocked(spawn).mock.calls[0] ?? [])[1];
		const args: readonly unknown[] = Array.isArray(spawnArgs) ? spawnArgs : [];
		const pathArg = String(args[args.length - 1]);
		expect(isAbsolute(pathArg)).toBe(true);
		expect(pathArg).toBe(resolve(relativeName));
	});

	// L12-05: a Bun binary ran `process.execPath -e <script>` as nycode itself (`-e` is --extension), so it never
	// read the FIFO. BUN_BE_BUN=1 makes it act as the Bun CLI.
	it("asks a Bun binary to act as the Bun CLI, and the read still works under Node", async () => {
		const fifo = join(root, "bun-pipe");
		execFileSync("mkfifo", [fifo]);
		// The writer blocks until the reader child opens the FIFO; the timeout kills it if none ever does.
		const writer = new Promise<void>((done, fail) => {
			execFile("sh", ["-c", 'printf fifo-data > "$1"', "sh", fifo], { timeout: 5000 }, (error) =>
				error ? fail(error) : done(),
			);
		});

		const data = await readFileWithFifoGuard(fifo, { fifoTimeoutMs: 5000 });
		await writer;

		expect(data.toString("utf-8")).toBe("fifo-data");
		expect(spawn).toHaveBeenCalledWith(
			process.execPath,
			expect.any(Array),
			expect.objectContaining({ env: expect.objectContaining({ BUN_BE_BUN: "1" }) }),
		);
	});
});

describe("isCredentialFilePath on case-insensitive volumes", () => {
	const home = join(root, "home");
	const agent = join(root, "agent");

	function setPlatform(value: NodeJS.Platform): void {
		Object.defineProperty(process, "platform", { configurable: true, value });
	}

	// F22-007: `~/.SSH/ID_RSA` named the same file on macOS and Windows but passed the exact-case comparison.
	it("matches differently cased credential paths on macOS and Windows", () => {
		for (const platform of ["darwin", "win32"] as const) {
			setPlatform(platform);
			expect(isCredentialFilePath(join(home, ".SSH", "ID_ed25519"), home, agent)).toBe(true);
			expect(isCredentialFilePath(join(home, ".AWS", "Credentials"), home, agent)).toBe(true);
			expect(isCredentialFilePath(join(agent, "AUTH.JSON"), home, agent)).toBe(true);
			expect(isCredentialFilePath(join(home, "x", ".CREDENTIALS.JSON"), home, agent)).toBe(true);
			expect(isCredentialFilePath(join(home, ".SSH", "ID_ed25519.PUB"), home, agent)).toBe(false);
		}
	});

	it("keeps the comparison exact on case-sensitive Linux", () => {
		setPlatform("linux");
		expect(isCredentialFilePath(join(home, ".SSH", "ID_ed25519"), home, agent)).toBe(false);
		expect(isCredentialFilePath(join(home, ".ssh", "id_ed25519"), home, agent)).toBe(true);
	});
});
