// The interactive TUI in a private tmux server: startup, a prompt round trip, narrow width and NO_COLOR.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type FakeLlm, reply, SESSION_TITLE, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { startTui, type Tui } from "../support/tmux.ts";

let llm: FakeLlm;
let box: Sandbox;
let tui: Tui | undefined;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	tui?.close();
	tui = undefined;
	box.cleanup();
	await llm.close();
});

/** The editor's frame: a run of box-drawing dashes (the prompt-ready check native-cli-e2e uses). */
const ready = (screen: string): boolean => /─{10}/.test(screen);

describe("tui", () => {
	for (const cols of [80, 48]) {
		test(`a prompt typed at ${cols} columns reaches the model and the reply renders without SGR under NO_COLOR`, async () => {
			tui = startTui(box, { cols, rows: 24, env: { NO_COLOR: "1" } });
			await tui.waitFor("the editor", ready, 40_000);
			llm.script(reply(`TUI-REPLY-${cols}`));
			tui.type("hello from tmux");
			tui.keys("Enter");
			const screen = await tui.waitFor("the reply", (s) => s.includes(`TUI-REPLY-${cols}`));
			expect(screen).toContain("hello from tmux");
			for (const line of screen.split("\n")) expect([...line].length).toBeLessThanOrEqual(cols);
			const colored = tui.pane({ escapes: true });
			// NO_COLOR: no foreground/background color SGR (30-37, 38;..., 40-47, 48;..., 90-97, 100-107).
			expect(colored).not.toMatch(/\x1b\[(?:[0-9;]*;)?(?:3[0-8]|4[0-8]|9[0-7]|10[0-7])(?:;[0-9;]*)?m/);
			expect(llm.turns()).toHaveLength(1);
			// After the first settled run of a UI session, session-title names it (the default responder's title).
			await llm.waitForRequests(2);
			expect(llm.requests[1]?.background).toBe("session-title");
			await tui.waitFor("the session title on screen", (s) => s.includes(SESSION_TITLE));
			expect(llm.unscripted).toHaveLength(0);
		});
	}
});
