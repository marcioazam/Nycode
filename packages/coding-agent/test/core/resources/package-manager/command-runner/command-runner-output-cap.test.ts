// runCommandCapture: stdout is capped at 64 MiB with an explicit error; stderr keeps only its last 64 KiB (L9-05).

import { describe, expect, it } from "vitest";
import { runCommandCapture } from "../../../../../src/core/resources/package-manager/command-runner.ts";

const MIB = 1024 * 1024;

describe("runCommandCapture output bounds", () => {
	it("rejects a child whose stdout passes 64 MiB, naming the cap, and stops it", async () => {
		// 80 MiB, then a line that must never be reached.
		const script =
			"const b=Buffer.alloc(MIB,120);for(let i=0;i<80;i++)process.stdout.write(b);setTimeout(()=>{},20000)";
		const started = Date.now();
		await expect(
			runCommandCapture(process.execPath, ["-e", `const MIB=${MIB};${script}`], { timeoutMs: 15_000 }),
		).rejects.toThrow(/wrote more than 64 MiB of output/);
		// The child is killed at the cap, not left to its own 20 s timer or the 15 s deadline.
		expect(Date.now() - started).toBeLessThan(12_000);
	}, 20_000);

	it("keeps a 64 MiB stdout that fits", async () => {
		const out = await runCommandCapture(
			process.execPath,
			["-e", `process.stdout.write(Buffer.alloc(${64 * MIB},120))`],
			{ timeoutMs: 15_000 },
		);
		expect(out.length).toBe(64 * MIB);
	}, 20_000);

	it("reports the tail of a huge stderr, not its head", async () => {
		const script = `process.stderr.write(Buffer.alloc(${3 * MIB},120));process.stderr.write("\\nthe-last-line");process.exitCode=3`;
		const error = await runCommandCapture(process.execPath, ["-e", script]).then(
			() => new Error("did not reject"),
			(e: unknown) => e as Error,
		);
		expect(error.message).toMatch(/failed with code 3/);
		expect(error.message.endsWith("the-last-line")).toBe(true);
		expect(error.message.length).toBeLessThan(64 * 1024 + 500);
	}, 20_000);
});
