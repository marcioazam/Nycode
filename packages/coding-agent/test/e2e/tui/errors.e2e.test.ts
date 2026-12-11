// Provider failures seen from the TUI: the error on screen and a usable prompt afterwards, plus a failed
// session-title request (the happy path of the title is covered by smoke.e2e.test.ts).
import { describe, expect, test } from "vitest";
import { httpError, lastUserText, reply, SESSION_TITLE } from "../support/fake-llm.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";
import { idle, squash, submit, useRig } from "./helpers.ts";

const rig = useRig();

describe("provider error on screen", () => {
	test("an HTTP 500 shows the provider's message and the TUI keeps taking prompts", async () => {
		rig.box.setSettings(NO_RECOVERY);
		const tui = await rig.start();
		rig.llm.script(httpError(500, "boom provider failure"), reply("AFTER-THE-ERROR"));

		await submit(tui, "first prompt");
		const failed = await tui.waitFor(
			"the provider error",
			(s) => squash(s).includes("boom provider failure") && idle(s),
		);
		expect(squash(failed)).toContain("500");
		expect(failed).not.toContain("AFTER-THE-ERROR");

		await submit(tui, "second prompt");
		await tui.waitFor("the next reply", (s) => s.includes("AFTER-THE-ERROR"));
		expect(rig.llm.turns().map(lastUserText)).toEqual(["first prompt", "second prompt"]);
		expect(tui.exitStatus()).toBeUndefined();
	});
});

describe("session title", () => {
	test("a failing title request leaves the session untitled and usable", async () => {
		rig.llm.route((request) =>
			request.background === "session-title" ? httpError(500, "title provider failure") : undefined,
		);
		const tui = await rig.start();
		rig.llm.script(reply("FIRST-ANSWER"), reply("SECOND-ANSWER"));

		await submit(tui, "first prompt");
		await tui.waitFor("the first answer", (s) => s.includes("FIRST-ANSWER") && idle(s));
		await rig.llm.waitForRequests(2);
		expect(rig.llm.requests[1]?.background).toBe("session-title");

		await submit(tui, "second prompt");
		const screen = await tui.waitFor("the second answer", (s) => s.includes("SECOND-ANSWER") && idle(s));
		expect(rig.llm.turns().map(lastUserText)).toEqual(["first prompt", "second prompt"]);
		expect(rig.llm.unscripted).toHaveLength(0);
		// No title, no invented one: the editor's top border is bare dashes.
		expect(screen).not.toContain(SESSION_TITLE);
		const borders = screen.split("\n").filter((line) => line.startsWith("╭"));
		expect(borders.at(-1)).toMatch(/^╭─+╮$/);
		expect(tui.exitStatus()).toBeUndefined();
	});
});
