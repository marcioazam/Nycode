import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteSessionFile } from "../../../../../../src/modes/interactive/components/session-selectors/session-selector/delete-session-file.ts";

vi.mock("node:child_process", async (importOriginal) => ({
	...(await importOriginal<object>()),
	execFile: vi.fn(),
}));

describe("deleteSessionFile", () => {
	const dirs: string[] = [];
	afterEach(() => {
		vi.mocked(execFile).mockReset();
		for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	// The TUI waits on the trash call: a hung `trash` must not freeze it.
	it("bounds the trash call and falls back to unlink when trash times out", async () => {
		const dir = mkdtempSync(join(tmpdir(), "delete-session-file-"));
		dirs.push(dir);
		const file = join(dir, "s.jsonl");
		writeFileSync(file, "{}\n");
		type ExecFileCallback = (error: Error | null, stdout: string, stderr: string) => void;
		const timedOut = Object.assign(new Error("execFile trash ETIMEDOUT"), { code: "ETIMEDOUT" });
		let trashOptions: { timeout?: number } | undefined;
		vi.mocked(execFile).mockImplementation(((
			_command: string,
			_args: readonly string[],
			options: { timeout?: number },
			callback: ExecFileCallback,
		) => {
			trashOptions = options;
			callback(timedOut, "", "");
			return {} as never;
		}) as never);

		const result = await deleteSessionFile(file);

		expect(trashOptions?.timeout).toBeGreaterThan(0);
		expect(result).toEqual({ ok: true, method: "unlink" });
		expect(existsSync(file)).toBe(false);
	});

	it("returns to the event loop while trash is still running", async () => {
		const dir = mkdtempSync(join(tmpdir(), "delete-session-file-"));
		dirs.push(dir);
		const file = join(dir, "s.jsonl");
		writeFileSync(file, "{}\n");

		type ExecFileCallback = (error: Error | null, stdout: string, stderr: string) => void;
		let trashCallback: ExecFileCallback | undefined;
		vi.mocked(execFile).mockImplementation(((
			_command: string,
			_args: readonly string[],
			_options: unknown,
			callback: ExecFileCallback,
		) => {
			trashCallback = callback;
			return {} as never;
		}) as never);

		const started = performance.now();
		const pending = deleteSessionFile(file);
		expect(performance.now() - started).toBeLessThan(150);
		expect(trashCallback).toBeDefined();

		trashCallback?.(new Error("trash missing"), "", "");
		await expect(pending).resolves.toEqual({ ok: true, method: "unlink" });
		expect(existsSync(file)).toBe(false);
	});
});
