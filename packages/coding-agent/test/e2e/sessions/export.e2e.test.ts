// HTML export of a session: `nycode --export <session> [output]` and the RPC `export_html` command.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { dataOf, exportedSessionData, rpcTest, sessionDirArgs, sessionFiles, sessionTest } from "./session-helpers.ts";

describe.concurrent("--export", () => {
	sessionTest(
		"writes a self-contained HTML page that embeds the conversation, at the output path given",
		async ({ llm, box }) => {
			llm.script(reply("EXPORT-REPLY-TEXT"));
			const first = await runCli(box, ["-p", "export this EXPORT-QUESTION", ...sessionDirArgs(box)]);
			expect(first.code, first.stderr).toBe(0);
			const session = sessionFiles(box.sessions)[0] ?? "";

			const output = join(box.work, "page.html");
			const run = await runCli(box, ["--export", session, output]);
			expect(run.code, run.stderr).toBe(0);
			expect(run.stdout).toContain(`Exported to: ${output}`);
			const html = readFileSync(output, "utf8");
			expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
			const data = exportedSessionData(html);
			expect(data).toContain("EXPORT-QUESTION");
			expect(data).toContain("EXPORT-REPLY-TEXT");
			expect(data).toContain(box.work);
		},
	);

	sessionTest(
		"without an output argument it derives the file name from the session in the working directory",
		async ({ llm, box }) => {
			llm.script(reply("DERIVED-REPLY"));
			await runCli(box, ["-p", "derive the name", ...sessionDirArgs(box)]);
			const session = sessionFiles(box.sessions)[0] ?? "";
			const run = await runCli(box, ["--export", session]);
			expect(run.code, run.stderr).toBe(0);
			const name = /Exported to: (nycode-session-.+\.html)/.exec(run.stdout)?.[1];
			expect(name).toBeDefined();
			expect(existsSync(join(box.work, name ?? ""))).toBe(true);
		},
	);

	sessionTest("a missing or corrupt session file exits 1 with the reason and writes no output", async ({ box }) => {
		const output = join(box.work, "never.html");
		const missing = await runCli(box, ["--export", join(box.work, "no-such-session.jsonl"), output]);
		expect(missing.code).toBe(1);
		expect(missing.stderr).toContain("File not found");
		const bad = box.write("bad.jsonl", "garbage\n");
		const corrupt = await runCli(box, ["--export", bad, output]);
		expect(corrupt.code).toBe(1);
		expect(corrupt.stderr).toContain("not a valid nycode session");
		expect(existsSync(output)).toBe(false);
	});
});

describe.concurrent("RPC export_html", () => {
	rpcTest(
		"writes the session to outputPath and returns the path; the page embeds the conversation",
		async ({ llm, box, rpc }) => {
			llm.script(reply("RPC-EXPORT-REPLY"));
			await rpc.prompt("rpc export RPC-EXPORT-QUESTION");
			const output = join(box.work, "rpc.html");
			const response = await rpc.request({ type: "export_html", outputPath: output });
			expect(response).toMatchObject({ command: "export_html", success: true, data: { path: output } });
			const data = exportedSessionData(readFileSync(output, "utf8"));
			expect(data).toContain("RPC-EXPORT-QUESTION");
			expect(data).toContain("RPC-EXPORT-REPLY");
		},
	);

	rpcTest("without outputPath it derives a file name in the working directory", async ({ llm, box, rpc }) => {
		llm.script(reply("DEFAULT-PATH-REPLY"));
		await rpc.prompt("default path");
		const response = await rpc.request({ type: "export_html" });
		expect(response).toMatchObject({ success: true });
		expect(existsSync(resolve(box.work, String(dataOf(response).path)))).toBe(true);
	});

	rpcTest(
		"an empty session and an unwritable path fail with an error and write nothing",
		async ({ llm, box, rpc }) => {
			const output = join(box.work, "empty.html");
			const empty = await rpc.request({ type: "export_html", outputPath: output });
			expect(empty).toMatchObject({ command: "export_html", success: false });
			expect(String(empty.error)).toContain("Nothing to export yet");
			expect(existsSync(output)).toBe(false);

			llm.script(reply("SOME-REPLY"));
			await rpc.prompt("now there is a conversation");
			const unwritable = await rpc.request({
				type: "export_html",
				outputPath: join(box.work, "no", "such", "dir.html"),
			});
			expect(unwritable).toMatchObject({ command: "export_html", success: false });
			expect(String(unwritable.error)).toContain("ENOENT");
			// A failed export leaves the session usable.
			llm.script(reply("STILL-WORKS"));
			await rpc.prompt("after the failed export");
			expect(dataOf(await rpc.request({ type: "get_last_assistant_text" })).text).toBe("STILL-WORKS");
		},
	);
});
