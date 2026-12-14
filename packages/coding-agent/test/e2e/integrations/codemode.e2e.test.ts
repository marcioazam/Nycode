// codemode: the model sends JavaScript that calls the real tools; the output, or the error, returns to the model.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: { permissions: { allow: ["Write", "Edit", "Bash"] } } });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

/** Runs one scripted codemode call and returns what the model saw as the tool result. */
async function runScript(code: string, args: string[] = []): Promise<string> {
	llm.script(toolCall("codemode", { code }), reply("CODEMODE-FINAL"));
	const run = await runCli(box, ["--tools", "read,codemode", ...args, "-p", "go"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("CODEMODE-FINAL");
	const last = llm.turns().at(-1);
	if (!last) throw new Error("the model got no request");
	return toolResults(last).join("\n");
}

describe("codemode", () => {
	test("a script reads a sandbox file through the real read tool and returns its content", async () => {
		box.write("note.txt", "CODEMODE-FILE-BODY\nsecond line\n");
		const result =
			await runScript(`const body = await tools.read({ path: ${JSON.stringify(join(box.work, "note.txt"))} });
return String(body).toUpperCase();`);
		expect(result).toContain("Script completed");
		expect(result).toContain("CODEMODE-FILE-BODY");
		const [first] = llm.turns();
		expect(first && toolNames(first)).toEqual(expect.arrayContaining(["codemode", "read"]));
	});

	test("a script calls a mutating tool for real and the file lands on disk", async () => {
		const target = join(box.work, "made-by-script.txt");
		const result = await runScript(
			`await tools.write({ path: ${JSON.stringify(target)}, content: "WRITTEN-BY-CODEMODE\\n" });
text("wrote");`,
			["--tools", "write,codemode"],
		);
		expect(result).toContain("Script completed");
		expect(readFileSync(target, "utf8")).toBe("WRITTEN-BY-CODEMODE\n");
	});

	test("console and text output keep their order and a store value survives to the next call", async () => {
		llm.script(
			toolCall("codemode", { code: 'store("k", { n: 41 }); console.log("LOGGED-LINE"); text("FIRST-TEXT");' }),
			toolCall("codemode", { code: "return load('k').n + 1;" }),
			reply("STORE-DONE"),
		);
		const run = await runCli(box, ["--tools", "codemode", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const [, second, third] = llm.turns();
		expect(second && toolResults(second).join("\n")).toMatch(/FIRST-TEXT[\s\S]*LOGGED-LINE/);
		expect(third && toolResults(third).join("\n")).toContain("42");
	});

	test("a syntax error comes back to the model as a failed script and the run goes on", async () => {
		const result = await runScript("const = ;");
		expect(result).toContain("Script failed");
	});

	test("a script that throws keeps its partial output and reports the error", async () => {
		const result = await runScript('text("BEFORE-THE-THROW"); throw new Error("E2E-SCRIPT-ERROR");');
		expect(result).toContain("Script failed");
		expect(result).toContain("BEFORE-THE-THROW");
		expect(result).toContain("Script error:");
		expect(result).toContain("E2E-SCRIPT-ERROR");
	});

	test("a rejected nested tool call (missing file) rejects inside the script with the tool's error text", async () => {
		const result =
			await runScript(`try { await tools.read({ path: ${JSON.stringify(join(box.work, "absent.txt"))} }); }
catch (error) { return "CAUGHT:" + String(error.message); }`);
		expect(result).toContain("CAUGHT:");
		expect(result).toMatch(/absent\.txt/);
	});
});
