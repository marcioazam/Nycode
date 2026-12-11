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
});
