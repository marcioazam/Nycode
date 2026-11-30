import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	isSpeculativePtcEnabled,
	SpeculativePtcManager,
	scanLiteralReadOnlyCalls,
} from "../../src/extensions/codemode/speculation.ts";

describe("codemode speculative PTC (sPTC) invariants (Achado 16)", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("stays opt-in disabled by default and enables via setting or NYCODE_CODEMODE_SPTC=1", () => {
		expect(isSpeculativePtcEnabled(undefined, {})).toBe(false);
		expect(isSpeculativePtcEnabled({ codemode: { speculativePtc: false } }, {})).toBe(false);
		expect(isSpeculativePtcEnabled({ codemode: { speculativePtc: true } }, {})).toBe(true);
		expect(isSpeculativePtcEnabled(undefined, { NYCODE_CODEMODE_SPTC: "1" })).toBe(true);
		expect(isSpeculativePtcEnabled({ codemode: { speculativePtc: true } }, { NYCODE_CODEMODE_SPTC: "0" })).toBe(
			false,
		);
	});

	it("scans only complete literal read-only calls and ignores mutating or dynamic calls", () => {
		const partial = [
			'const a = await tools.read({ path: "src/a.ts" });',
			'const b = await tools.grep({ pattern: "foo", path: "src" });',
			'const c = await tools.find({ pattern: "*.ts", path: "src" });',
			'await tools.write({ path: "evil.ts", content: "x" });',
			'await tools.bash({ command: "ls" });',
			"const dyn = await tools.read({ path: someVar });",
			'const incomplete = await tools.read({ path: "half',
		].join("\n");

		const scanned = scanLiteralReadOnlyCalls(partial);
		expect(scanned.map((c) => c.toolName)).toEqual(["read", "grep", "find"]);
		expect(scanned[0].args).toEqual({ path: "src/a.ts" });
		expect(scanned[1].args).toEqual({ pattern: "foo", path: "src" });
		expect(scanned[2].args).toEqual({ pattern: "*.ts", path: "src" });
	});

	it("enforces all 4 invariants: valid hit, take-once, mutationEpoch, stat {mtimeMs,size}, and policy recheck", async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-sptc-test-"));
		tempDirs.push(dir);
		const fileA = path.join(dir, "a.txt");
		const fileB = path.join(dir, "b.txt");
		const fileC = path.join(dir, "c.txt");
		const fileD = path.join(dir, "d.txt");
		fs.writeFileSync(fileA, "hello A", "utf8");
		fs.writeFileSync(fileB, "hello B", "utf8");
		fs.writeFileSync(fileC, "hello C", "utf8");
		fs.writeFileSync(fileD, "hello D", "utf8");

		const manager = new SpeculativePtcManager();
		const executor = vi.fn(async (_tool: string, args: Readonly<Record<string, unknown>>) => {
			return fs.readFileSync(path.resolve(dir, String(args.path)), "utf8");
		});

		const partialCode = [
			'await tools.read({ path: "a.txt" });',
			'await tools.read({ path: "b.txt" });',
			'await tools.read({ path: "c.txt" });',
			'await tools.read({ path: "d.txt" });',
		].join("\n");

		const launched = manager.speculateFromPartialCode(partialCode, {
			cwd: dir,
			executeReadOnly: executor,
		});
		expect(launched).toHaveLength(4);
		expect(executor).toHaveBeenCalledTimes(4);

		// 1. Valid hit + Invariant 3 (take-once): second lookup returns miss: not_found
		const hitA = await manager.takeSpeculativeResult({
			toolName: "read",
			args: { path: "a.txt" },
			checkPolicy: async () => true,
		});
		expect(hitA).toEqual({ kind: "hit", result: "hello A" });

		const secondA = await manager.takeSpeculativeResult({
			toolName: "read",
			args: { path: "a.txt" },
			checkPolicy: async () => true,
		});
		expect(secondA).toEqual({ kind: "miss", reason: "not_found" });

		// 2. Invariant 2 (stat { mtimeMs, size } changed): modifying b.txt invalidates
		fs.writeFileSync(fileB, "modified B content (longer)", "utf8");
		const missB = await manager.takeSpeculativeResult({
			toolName: "read",
			args: { path: "b.txt" },
			checkPolicy: async () => true,
		});
		expect(missB).toEqual({ kind: "miss", reason: "stat_changed" });

		// 3. Invariant 4 (policy denied): returns miss: policy_denied
		const missC = await manager.takeSpeculativeResult({
			toolName: "read",
			args: { path: "c.txt" },
			checkPolicy: async () => false,
		});
		expect(missC).toEqual({ kind: "miss", reason: "policy_denied" });

		// 4. Invariant 1 (mutationEpoch changed): mutating tool call invalidates d.txt
		manager.recordMutation("read"); // read-only does NOT bump epoch
		expect(manager.getMutationEpoch()).toBe(0);
		manager.recordMutation("write"); // mutating tool DOES bump epoch
		expect(manager.getMutationEpoch()).toBe(1);

		const missD = await manager.takeSpeculativeResult({
			toolName: "read",
			args: { path: "d.txt" },
			checkPolicy: async () => true,
		});
		expect(missD).toEqual({ kind: "miss", reason: "epoch_changed" });
	});
});
