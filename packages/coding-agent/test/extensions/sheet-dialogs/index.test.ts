// The folha sheets are custom() components, so they replace ui.confirm and ui.notify only in the TUI: in RPC, ACP and
// print, custom() has no terminal and the sheet confirm denied every permission request (T67, docs/specs/0013).
import { expect, test } from "vitest";
import type { ExtensionAPI, ExtensionMode } from "../../../src/core/extensions/types.ts";
import sheetDialogs from "../../../src/extensions/sheet-dialogs/index.ts";

type SessionStart = (event: unknown, ctx: { hasUI: boolean; mode: ExtensionMode; ui: object }) => void;

function startSession(mode: ExtensionMode) {
	let onStart: SessionStart | undefined;
	const api = {
		registerCommand: () => {},
		on: (event: string, handler: SessionStart) => {
			if (event === "session_start") onStart = handler;
		},
	} as unknown as ExtensionAPI;
	sheetDialogs(api);
	if (!onStart) throw new Error("sheet-dialogs registered no session_start handler");
	const confirm = async () => true;
	const notify = () => {};
	const ui = { confirm, notify, select: async () => undefined, custom: async () => undefined };
	onStart({ type: "session_start" }, { hasUI: true, mode, ui });
	return { ui, confirm, notify };
}

test.each<ExtensionMode>(["rpc", "json", "print"])("keeps the host confirm and notify in mode %s", (mode) => {
	const { ui, confirm, notify } = startSession(mode);
	expect(ui.confirm).toBe(confirm);
	expect(ui.notify).toBe(notify);
});

test("installs the sheet confirm and notify in the TUI", () => {
	const { ui, confirm, notify } = startSession("tui");
	expect(ui.confirm).not.toBe(confirm);
	expect(ui.notify).not.toBe(notify);
});
