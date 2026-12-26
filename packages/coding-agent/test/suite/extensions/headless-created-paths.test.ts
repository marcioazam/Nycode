// H-N18 (ADR-0061) through the real session path: the verification reminder of a long headless run lists the files that the
// request or the commands named and that were not there before; one that was there is never listed.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import completionGate, { VERIFY_REMINDER } from "../../../src/extensions/completion-gate/index.ts";
import { createHarness, getMessageText, type Harness } from "../harness.ts";

const ENV = ["NYCODE_COMPLETION_GATE", "NYCODE_SUBAGENT", "NYCODE_SUBAGENT_DEPTH", "NYCODE_VERIFY_REMINDER"];
let saved: NodeJS.ProcessEnv;
let dir: string;
const harnesses: Harness[] = [];

beforeEach(() => {
	saved = { ...process.env };
	for (const k of ENV) delete process.env[k];
	dir = mkdtempSync(join(tmpdir(), "hn18-suite-"));
});
afterEach(() => {
	try {
		for (const harness of harnesses.splice(0)) harness.cleanup();
	} finally {
		rmSync(dir, { recursive: true, force: true });
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	}
});

/** A session whose `bash` writes the path after `>`, and for `node vm.js` a frame. */
async function session(): Promise<Harness> {
	const harness = await createHarness({
		extensionFactories: [
			(nycode) =>
				nycode.registerTool({
					name: "bash",
					label: "bash",
					description: "fake",
					parameters: Type.Object({ command: Type.String() }),
					execute: async (_id, { command }) => {
						const target = command === "node vm.js" ? join(dir, "frame.bmp") : /> (\S+)$/.exec(command)?.[1];
						if (target) writeFileSync(target, "x");
						return { content: [{ type: "text", text: "ok" }], details: undefined };
					},
				}),
			completionGate,
		],
	});
	harnesses.push(harness);
	await harness.session.bindExtensions({}); // no UI
	return harness;
}

/** Runs `commands` one call at a time for `request`; returns the reminder. */
async function reminderAfter(request: string, commands: string[], harness?: Harness): Promise<string | undefined> {
	harness ??= await session();
	let reminder: string | undefined;
	harness.setResponses([
		...commands.map((command) =>
			fauxAssistantMessage([fauxToolCall("bash", { command })], { stopReason: "toolUse" }),
		),
		fauxAssistantMessage("done"),
		(context) => {
			const last = context.messages.at(-1);
			reminder = last && last.role === "user" ? getMessageText(last) : undefined;
			return fauxAssistantMessage("OK");
		},
	]);
	await harness.session.prompt(request);
	return reminder;
}

const steps = (...first: string[]) => [...first, ...Array.from({ length: 7 - first.length }, (_, i) => `true ${i}`)];

describe("files that the run created, in the verification reminder (suite)", () => {
	it("lists what was not there before, from the request and from the commands", async () => {
		const [frame, out, old] = [join(dir, "frame.bmp"), join(dir, "out.txt"), join(dir, "old.txt")];
		writeFileSync(old, "of the user");
		const reminder = await reminderAfter(
			`Frames go to ${frame}.`,
			steps("node vm.js", `run > ${out}`, `run > ${old}`),
		);
		expect(reminder).toContain(
			`These files did not exist before your run: ${frame}, ${out}. When your checks are done`,
		);
		expect(reminder).not.toContain(old);
		expect(existsSync(frame)).toBe(true); // Nycode deletes nothing itself
	});

	it("does not list what an earlier request of the same process made", async () => {
		const [first, second] = [join(dir, "first.txt"), join(dir, "second.txt")];
		const harness = await session();
		expect(await reminderAfter(`Write ${first}.`, steps(`run > ${first}`), harness)).toContain(`run: ${first}. When`);
		expect(await reminderAfter(`Write ${second}.`, steps(`run > ${second}`), harness)).toContain(
			`run: ${second}. When`,
		);
	});

	it("keeps the reminder as it is when the run left nothing new", async () => {
		expect(await reminderAfter("Look around.", steps(`ls ${dir}`))).toBe(VERIFY_REMINDER);
	});
});
