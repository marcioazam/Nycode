import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Args } from "../../../src/cli/args/args.ts";
import { createSessionManager } from "../../../src/cli/startup/session-selection.ts";
import type { SettingsManager } from "../../../src/core/settings/settings-manager.ts";
import { resolveFromPr } from "../../../src/core/worktree/manager.ts";

vi.mock("node:child_process", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	execFileSync: vi.fn(),
}));
vi.mock("../../../src/core/worktree/manager.ts", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	resolveFromPr: vi.fn(),
}));

const dirs: string[] = [];
afterEach(() => {
	vi.resetAllMocks();
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("--from-pr checkout", () => {
	it("passes the PR head branch to git after --end-of-options, so a branch named like an option stays a ref", async () => {
		const dir = mkdtempSync(join(tmpdir(), "nycode-from-pr-"));
		dirs.push(dir);
		const branch = "--orphan=pwned";
		vi.mocked(resolveFromPr).mockResolvedValue({
			kind: "not_found",
			reason: "no session",
			prRef: { provider: "github", url: "https://github.com/o/r/pull/7", number: 7, branch },
		});
		vi.spyOn(console, "error").mockImplementation(() => undefined);

		await createSessionManager(
			{ fromPr: true, messages: [], fileArgs: [] } as unknown as Args,
			dir,
			dir,
			{} as SettingsManager,
		);

		expect(execFileSync).toHaveBeenCalledWith("git", ["checkout", "--end-of-options", branch], expect.anything());
	});
});
