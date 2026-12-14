// The binary's launcher must stay small: the CLI is a second embedded entrypoint, loaded only by the process that
// runs it (the interactive supervisor never does).
import { describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
	launchWith: vi.fn(),
	cliMainLoaded: vi.fn(),
	runCli: vi.fn(),
}));

vi.mock("../../src/bun/sandbox-env-setup.ts", () => ({}));
vi.mock("../../src/core/lifecycle/supervisor.ts", () => ({ launchWith: hoisted.launchWith }));
vi.mock("../../src/bun/runtime-setup.ts", () => {
	throw new Error("the launcher evaluated runtime-setup.ts");
});
vi.mock("../../src/cli/run.ts", () => {
	throw new Error("the launcher evaluated cli/run.ts");
});
vi.mock("../../src/bun/cli-main.ts", () => {
	hoisted.cliMainLoaded();
	return { runCli: hoisted.runCli };
});

describe("Bun launcher entry", () => {
	it("hands launchWith() a loader for cli-main without evaluating the CLI", async () => {
		await import("../../src/bun/cli.ts");
		expect(hoisted.launchWith).toHaveBeenCalledTimes(1);
		expect(hoisted.cliMainLoaded).not.toHaveBeenCalled();
		const [args, loader] = hoisted.launchWith.mock.calls[0] as unknown as [string[], () => Promise<unknown>];
		expect(args).toEqual(process.argv.slice(2));
		await expect(loader()).resolves.toEqual({ runCli: hoisted.runCli });
		expect(hoisted.cliMainLoaded).toHaveBeenCalledTimes(1);
	});

	// In the binary the CLI is a relative string: Bun embeds it at dist/bun/cli-main.js under the common entrypoint
	// directory, and on Windows an absolute B:\~BUN URL did not map back to an embedded entrypoint (config.ts).
	it.each([
		["the Linux and macOS binary", "file:///$bunfs/root/nycode", "./dist/bun/cli-main.js"],
		["the Windows binary", "file:///B:/~BUN/root/nycode.exe", "./dist/bun/cli-main.js"],
		["the Windows binary, encoded", "file:///B:/%7EBUN/root/nycode.exe", "./dist/bun/cli-main.js"],
		["the TypeScript source", "file:///repo/src/bun/cli.ts", "file:///repo/src/bun/cli-main.ts"],
		["the uncompiled dist", "file:///repo/dist/bun/cli.js", "file:///repo/dist/bun/cli-main.js"],
	])("points %s at its cli-main", async (_label, moduleUrl, expected) => {
		const { cliMainSpecifier } = await import("../../src/bun/cli.ts");
		expect(cliMainSpecifier(moduleUrl)).toBe(expected);
	});
});
