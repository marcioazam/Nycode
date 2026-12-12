// launch() runs the CLI through the loader its caller gives, the default one only for the Node entry.
import { describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
	defaultRunCli: vi.fn(),
	runCli: vi.fn(),
}));

vi.mock("../../src/cli/run.ts", () => ({ runCli: hoisted.defaultRunCli }));

const { launch } = await import("../../src/core/lifecycle/launch.ts");

describe("launch()", () => {
	it("runs the CLI of the given loader instead of the default one", async () => {
		const done = new Promise<void>((resolve) => hoisted.runCli.mockImplementationOnce(() => resolve()));
		launch(["--version"], () => Promise.resolve({ runCli: hoisted.runCli }));
		await done;
		expect(hoisted.runCli).toHaveBeenCalledWith(["--version"]);
		expect(hoisted.defaultRunCli).not.toHaveBeenCalled();
	});

	it("loads cli/run.ts when no loader is given", async () => {
		const done = new Promise<void>((resolve) => hoisted.defaultRunCli.mockImplementationOnce(() => resolve()));
		launch(["--version"]);
		await done;
		expect(hoisted.defaultRunCli).toHaveBeenCalledWith(["--version"]);
	});
});
