import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requireEvalAuthFile } from "../src/docker.ts";

const temporaryDirectories: string[] = [];

function stageHostAuth(text: string | undefined): { agentDir: string; scratch: string } {
	const agentDir = mkdtempSync(join(tmpdir(), "nycode-eval-host-agent-"));
	const scratch = mkdtempSync(join(tmpdir(), "nycode-eval-scratch-"));
	temporaryDirectories.push(agentDir, scratch);
	if (text !== undefined) writeFileSync(join(agentDir, "auth.json"), text, { mode: 0o600 });
	vi.stubEnv("NYCODE_CODING_AGENT_DIR", agentDir);
	vi.stubEnv("TMPDIR", scratch);
	return { agentDir, scratch };
}

beforeEach(() => {
	vi.spyOn(process, "once").mockReturnValue(process);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("requireEvalAuthFile (soteiros F5, F6)", () => {
	it("copies only the selected provider's entry to a 0600 file in a 0700 directory", () => {
		const hostText = JSON.stringify({
			anthropic: { type: "api_key", key: "leak_keep" },
			openai: { type: "api_key", key: "leak_other" },
		});
		const { agentDir, scratch } = stageHostAuth(hostText);

		const filtered = requireEvalAuthFile("anthropic");

		const text = readFileSync(filtered, "utf8");
		expect(text).not.toContain("leak_other");
		expect(JSON.parse(text)).toEqual({ anthropic: { type: "api_key", key: "leak_keep" } });
		expect(dirname(dirname(filtered))).toBe(scratch);
		expect(basename(dirname(filtered))).toMatch(/^nycode-eval-auth-/);
		expect(statSync(filtered).mode & 0o777).toBe(0o600);
		expect(statSync(dirname(filtered)).mode & 0o777).toBe(0o700);
		expect(readFileSync(join(agentDir, "auth.json"), "utf8")).toBe(hostText);
	});

	it("removes the filtered copy's directory when the process exits", () => {
		stageHostAuth(JSON.stringify({ anthropic: { type: "api_key", key: "leak_keep" } }));

		const directory = dirname(requireEvalAuthFile("anthropic"));

		const exitCall = vi.mocked(process.once).mock.calls.find(([event]) => event === "exit");
		expect(exitCall).toBeDefined();
		exitCall?.[1]();
		expect(existsSync(directory)).toBe(false);
	});

	it("rejects invalid JSON without echoing the file content", () => {
		stageHostAuth('{"anthropic": leak_secret}');

		let failure: unknown;
		try {
			requireEvalAuthFile("anthropic");
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(Error);
		const messages: string[] = [];
		for (let link: unknown = failure; link instanceof Error; link = link.cause) messages.push(link.message);
		expect(messages.join("\n")).not.toContain("leak_");
		expect(failure).toHaveProperty("message", expect.stringContaining("is not valid JSON"));
		expect(failure).not.toHaveProperty("cause");
	});

	it.each([
		{ name: "a missing file", text: undefined },
		{ name: "an array", text: "[]" },
		{ name: "null", text: "null" },
		{ name: "no entry for the provider", text: JSON.stringify({ openai: { type: "api_key", key: "x" } }) },
	])("rejects $name before creating a filtered copy", ({ text }) => {
		const { scratch } = stageHostAuth(text);

		expect(() => requireEvalAuthFile("anthropic")).toThrow(/^Eval authentication file /);
		expect(readdirSync(scratch).filter((entry) => entry.startsWith("nycode-eval-auth-"))).toEqual([]);
	});
});
