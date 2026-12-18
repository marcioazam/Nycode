// Builtin TUI commands, part 1: the model pickers (/model, /scoped-models and their keys) and the account commands
// (/login, /logout, /trust). OAuth needs a real browser and provider, so only the API-key path and the lists run here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { waitFor } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import type { Tui } from "../support/tmux.ts";
import { command, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

const rig = useUiRig();

const json = (path: string): Record<string, unknown> =>
	JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
const settings = (): Record<string, unknown> => json(join(rig.box.agentDir, "settings.json"));
/** The stored credentials; the file may not exist yet (or be an empty object) when nothing was saved. */
const auth = (): Record<string, unknown> => {
	try {
		return json(join(rig.box.agentDir, "auth.json"));
	} catch {
		return {};
	}
};

/** Types `/cmd arg`, takes the argument's autocomplete (the first Enter) and submits (the second). */
async function commandWithCompletion(tui: Tui, text: string, option: string): Promise<void> {
	tui.type(text);
	await tui.waitFor(`the completion for "${text}"`, (s) => s.includes(`→ ${option}`));
	tui.keys("Enter");
	await tui.waitFor("the completion taken", (s) => !s.includes(`→ ${option}`));
	tui.keys("Enter");
}

/** Screen row (0-based) of the first line holding `text`; -1 when none. */
const rowOf = (screen: string, text: string): number => screen.split("\n").findIndex((line) => line.includes(text));

/** Types a search into a selector and waits until the filter shows it. */
async function search(tui: Tui, text: string): Promise<void> {
	tui.type(text);
	await tui.waitFor(`"${text}" in the search`, (s) => squash(s).includes(`> ${text}`));
}

describe("/model", () => {
	test("K2-1 /model <id> switches the session model at once, without touching the default; the next request uses it", async () => {
		const tui = await rig.start();
		await commandWithCompletion(tui, "/model m2", "m2");
		await tui.waitFor("the switch notice", (s) => s.includes("Model: m2"));
		expect(settings().defaultModel).toBe("m1");
		rig.llm.script(reply("ANSWER-ON-M2"));
		await submit(tui, "which model");
		await tui.waitFor("the answer", (s) => s.includes("ANSWER-ON-M2"));
		expect(rig.llm.turns()).toHaveLength(1);
		expect(rig.llm.turns()[0]?.body.model).toBe("m2");
	});

	test("K2-1 failure: an id that matches no model opens the selector with the search filled and switches nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/model nosuchmodel");
		const screen = await tui.waitFor("the filtered selector", (s) => s.includes("No matching models"));
		expect(squash(screen)).toContain("> nosuchmodel");
		tui.keys("Escape");
		const closed = await tui.waitFor("the selector closed", settled);
		expect(closed).not.toContain("Model: ");
		expect(closed).toContain("Fake m1");
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("K2-2 the selector: Enter picks for this session only, Ctrl+S also saves the default; Alt+P opens it and Ctrl+L does not", async () => {
		const tui = await rig.start();
		// claude-compat binds app.model.select to Alt+P; Ctrl+L stays the terminal redraw (docs/claude-code-compat.md).
		tui.keys("C-l");
		tui.type("x");
		const barrier = await tui.waitFor("a typed barrier", (s) => s.includes("❯ x"));
		expect(barrier).not.toContain("Enter to select");
		tui.keys("BSpace");
		tui.keys("M-p");
		const opened = await tui.waitFor("the model selector", (s) => s.includes("Enter to select"));
		expect(opened).toContain("Ctrl+S to set as default");
		for (const id of ["m1", "m2", "mcost", "tiny", "a1"]) expect(opened).toContain(id);

		await search(tui, "tiny");
		tui.keys("Enter");
		await tui.waitFor("the session-only notice", (s) => s.includes("Model: tiny"));
		expect(settings().defaultModel).toBe("m1");

		tui.keys("M-p");
		await tui.waitFor("the selector again", (s) => s.includes("Enter to select"));
		await search(tui, "mcost");
		tui.keys("C-s");
		await tui.waitFor("the default notice", (s) => s.includes("Default model: fake/mcost"));
		// The keypress renders the notice on nextTick, before the queued settings write runs: wait for the file.
		await waitFor("the saved default", () => settings().defaultModel === "mcost");
		expect(settings().defaultModel).toBe("mcost");
		expect(settings().defaultProvider).toBe("fake");
		rig.llm.script(reply("ANSWER-ON-MCOST"));
		await submit(tui, "which model now");
		await tui.waitFor("the answer", (s) => s.includes("ANSWER-ON-MCOST"));
		expect(rig.llm.turns()[0]?.body.model).toBe("mcost");
	});

	test("K2-2 app.model.select follows keybindings.json: bound to Ctrl+L it opens the selector there and Alt+P no longer does", async () => {
		rig.box.writeAgent("keybindings.json", `${JSON.stringify({ "app.model.select": "ctrl+l" })}\n`);
		const tui = await rig.start();
		tui.keys("M-p");
		tui.type("x");
		const barrier = await tui.waitFor("a typed barrier", (s) => s.includes("❯ x"));
		expect(barrier).not.toContain("Enter to select");
		tui.keys("BSpace");
		tui.keys("C-l");
		const opened = await tui.waitFor("the model selector", (s) => s.includes("Enter to select"));
		expect(opened).toContain("[fakeant]");
		tui.keys("Escape");
		await tui.waitFor("the selector closed", settled);
	});
});

describe("/scoped-models", () => {
	test("K2-3 the dialog's keys: clear, enable all, toggle, provider, reorder and save", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/scoped-models");
		const open = await tui.waitFor(
			"the dialog",
			(s) => s.includes("Model Configuration") && s.includes("all enabled"),
		);
		expect(open).toContain("Session-only. Ctrl+S to save to settings.");
		expect(squash(open)).toContain(
			"Ctrl+A all · Ctrl+X clear · Ctrl+P provider · Alt+Up/Alt+Down reorder · Ctrl+S save",
		);

		tui.keys("C-x"); // app.models.clearAll
		const cleared = await tui.waitFor("nothing enabled", (s) => s.includes("0/5 enabled (unsaved)"));
		expect(cleared).not.toContain("✓");
		tui.keys("C-a"); // app.models.enableAll
		await tui.waitFor("all enabled again", (s) => s.includes("all enabled (unsaved)"));

		tui.keys("C-p"); // app.models.toggleProvider on m1: the four `fake` models go off, fakeant/a1 stays
		const providerOff = await tui.waitFor("only a1 left", (s) => s.includes("1/5 enabled (unsaved)"));
		expect(providerOff.split("\n").filter((line) => line.includes("✓ "))).toHaveLength(1);
		expect(providerOff).toMatch(/✓ a1 \(Fake a1\) \[fakeant\]/);
		tui.keys("Down"); // m1, now disabled: the provider is not fully enabled, so the key turns it all on
		tui.keys("C-p");
		await tui.waitFor("all enabled by the provider key", (s) => s.includes("all enabled (unsaved)"));

		tui.keys("C-x");
		await tui.waitFor("cleared again", (s) => s.includes("0/5 enabled (unsaved)"));
		for (const id of ["m1", "m2"]) {
			await search(tui, id);
			tui.keys("Enter"); // toggle on, in the order picked: [m1, m2]
			await tui.waitFor(`${id} on`, (s) => s.includes("✓ "));
			tui.keys("C-u"); // clear the search
			await tui.waitFor("the search cleared", (s) => !squash(s).includes(`> ${id}`));
		}
		const picked = await tui.waitFor("two enabled", (s) => s.includes("2/5 enabled (unsaved)"));
		expect(rowOf(picked, "m1 (Fake m1)")).toBeLessThan(rowOf(picked, "m2 (Fake m2)"));
		expect(settings().enabledModels).toBeUndefined(); // still session-only

		const reorder = async (id: string, key: string, first: string, second: string): Promise<void> => {
			await search(tui, id);
			tui.keys(key); // app.models.reorderDown / reorderUp
			tui.keys("C-u");
			await tui.waitFor(`${first} above ${second}`, (s) => {
				const a = rowOf(s, `${first} (Fake ${first})`);
				const b = rowOf(s, `${second} (Fake ${second})`);
				return a >= 0 && b >= 0 && a < b && !squash(s).includes(`> ${id}`);
			});
		};
		await reorder("m1", "M-Down", "m2", "m1");
		await reorder("m1", "M-Up", "m1", "m2");
		await reorder("m2", "M-Up", "m2", "m1");

		tui.keys("C-s"); // app.models.save
		const saved = await tui.waitFor("the save notice", (s) => s.includes("Model selection saved to settings"));
		expect(saved).not.toContain("(unsaved)");
		// As above: the save notice can reach the screen before the queued write lands.
		await waitFor("the saved selection", () => settings().enabledModels !== undefined);
		expect(settings().enabledModels).toEqual(["fake/m2", "fake/m1"]);
		tui.keys("Escape");
		await tui.waitFor("the dialog closed", settled);
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("K2-3 a saved scope limits /model: the selector lists only those models and an id outside the scope switches nothing", async () => {
		rig.box.setSettings({ enabledModels: ["fake/m2", "fake/m1"] });
		const tui = await rig.start();
		await command(tui, "/model");
		const list = await tui.waitFor("the scoped list", (s) => s.includes("Enter to select"));
		expect(list).toContain("m1 (Fake m1)");
		expect(list).toContain("m2 (Fake m2)");
		for (const out of ["mcost", "tiny", "a1 "]) expect(list).not.toContain(out);
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		await command(tui, "/model tiny");
		const none = await tui.waitFor("the selector with the search", (s) => s.includes("No matching models"));
		expect(none).not.toContain("Model: tiny");
		tui.keys("Escape");
		await tui.waitFor("closed again", settled);
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/login and /logout", () => {
	test("K2-4 /logout with nothing stored says so; /login lists the methods and the providers and Esc leaves auth.json alone", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/logout");
		const none = await tui.waitFor("the empty notice", (s) => squash(s).includes("No stored credentials to remove."));
		expect(squash(none)).toContain("environment variables and models.json config are unchanged");

		await command(tui, "/login");
		const methods = await tui.waitFor("the method list", (s) => s.includes("Select authentication method:"));
		expect(methods).toContain("Sign in with an account");
		expect(methods).toContain("Sign in with an API key");
		tui.keys("Enter"); // the account (OAuth) providers; none is started
		const accounts = await tui.waitFor("the account providers", (s) => s.includes("Select provider to configure:"));
		expect(accounts).toContain("OpenRouter");
		tui.keys("Escape"); // back to the method list
		await tui.waitFor("the method list again", (s) => s.includes("Select authentication method:"));
		tui.keys("Escape");
		await tui.waitFor("the dialog closed", settled);

		await command(tui, "/login nosuchprovider");
		const missing = await tui.waitFor("the empty provider list", (s) => s.includes("No matching providers"));
		expect(missing).toContain("Select provider to configure:");
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		expect(auth()).toEqual({}); // nothing was saved
	});

	// Red on purpose: auth.ts:498 sends a cancelled login back to the method list only for the message "Login cancelled",
	// but cancelling the API-key prompt rejects with the runtime's AbortError, so the user sees "Failed to save API key".
	test("K2-4 failure: Esc in the API-key prompt goes back to the method list, saves nothing and reports no error", async () => {
		const tui = await rig.start({ rows: 40 });
		await commandWithCompletion(tui, "/login openrouter", "openrouter");
		await tui.waitFor("the method list", (s) => s.includes("Select authentication method for OpenRouter:"));
		tui.keys("Down", "Enter"); // "Sign in with an API key"
		await tui.waitFor(
			"the key prompt",
			(s) => s.includes("Login to OpenRouter") && !s.includes("Select authentication"),
		);
		tui.type("sk-or-FAKE-ESC");
		tui.keys("Escape");
		const back = await tui.waitFor(
			"the screen after Esc",
			(s) => s.includes("Select authentication method for OpenRouter:") || s.includes("Failed to save"),
		);
		expect(back).not.toContain("Failed to save API key");
		expect(back).toContain("Select authentication method for OpenRouter:");
		expect(auth()).toEqual({});
	});

	test("K2-4 the API-key path stores the key in auth.json without echoing it; /logout removes it and Esc there removes nothing", async () => {
		const tui = await rig.start({ rows: 40 });
		await commandWithCompletion(tui, "/login openrouter", "openrouter");
		await tui.waitFor("the method list", (s) => s.includes("Select authentication method for OpenRouter:"));
		tui.keys("Down", "Enter");
		await tui.waitFor(
			"the key prompt again",
			(s) => s.includes("Login to OpenRouter") && !s.includes("Select authentication"),
		);
		tui.type("sk-or-FAKE-KEY-123");
		const typed = await tui.waitFor("the masked input", (s) => /> \S/.test(s));
		expect(typed).not.toContain("FAKE-KEY-123");
		tui.keys("Enter");
		const saved = await tui.waitFor("the saved notice", (s) => squash(s).includes("Saved API key for OpenRouter."));
		expect(squash(saved)).toContain(`Credentials saved to ${join(rig.box.agentDir, "auth.json")}`);
		expect(auth()).toEqual({ openrouter: { type: "api_key", key: "sk-or-FAKE-KEY-123" } });

		await command(tui, "/logout");
		const list = await tui.waitFor("the stored providers", (s) => s.includes("Select provider to logout:"));
		expect(list).toContain("OpenRouter");
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		expect(auth()).toHaveProperty("openrouter"); // Esc removed nothing

		await command(tui, "/logout");
		await tui.waitFor("the stored providers again", (s) => s.includes("Select provider to logout:"));
		tui.keys("Enter");
		const removed = await tui.waitFor("the removed notice", (s) =>
			squash(s).includes("Removed stored API key for OpenRouter."),
		);
		expect(squash(removed)).toContain("Environment variables and models.json config are unchanged.");
		expect(auth()).not.toHaveProperty("openrouter");
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/trust", () => {
	test("K2-5 the dialog shows the saved decision; Do not trust and Trust parent write trust.json; Esc writes nothing", async () => {
		const trustFile = join(rig.box.agentDir, "trust.json");
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/trust");
		const open = await tui.waitFor("the dialog", (s) => s.includes("Project trust"));
		expect(open).toContain(rig.box.work);
		expect(open).toContain("Saved decision: none");
		expect(open).toContain("Current session: trusted");
		expect(open).toMatch(/→\s+Trust\n/);
		expect(open).toContain(`Trust parent folder (${rig.box.root})`);
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		expect(() => json(trustFile)).toThrow();

		await command(tui, "/trust");
		await tui.waitFor("the dialog again", (s) => s.includes("Project trust"));
		tui.keys("Down", "Down", "Enter"); // Do not trust
		const untrusted = await tui.waitFor("the saved notice", (s) =>
			squash(s).includes("Saved trust decision: untrusted."),
		);
		expect(squash(untrusted)).toContain("Restart nycode for this to take effect.");
		expect(json(trustFile)).toEqual({ [rig.box.work]: false });

		await command(tui, "/trust");
		const again = await tui.waitFor("the saved decision", (s) => s.includes("Saved decision: untrusted"));
		expect(squash(again)).toContain(`Saved decision: untrusted (${rig.box.work})`);
		expect(again).toMatch(/→ ✓ Do not trust/);
		tui.keys("Up", "Enter"); // Trust parent folder
		await tui.waitFor("the trusted notice", (s) => squash(s).includes("Saved trust decision: trusted."));
		expect(json(trustFile)).toEqual({ [rig.box.root]: true });
	});
});
