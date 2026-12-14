// folha: confirmações seguras em português, saídas /context /memory /agents /hooks em folha e /painel. Desligue com NYCODE_FOLHA=0.
import { homedir } from "node:os";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { installConfirm } from "./confirm.ts";
import { installNotify } from "./info.ts";
import { registerPainel } from "./overview-panel.ts";

export default function (nycode: ExtensionAPI): void {
	if (process.env.NYCODE_FOLHA === "0") return;
	registerPainel(nycode);
	nycode.on("session_start", (_event, ctx) => {
		// The sheets are custom() components, which need a terminal: in RPC custom() returns undefined
		// (docs/rpc-extension-ui.md), so every confirm answered false and info notices vanished without a request.
		if (!ctx.hasUI || ctx.mode !== "tui") return;
		installConfirm(ctx.ui);
		installNotify(ctx.ui, homedir());
	});
}
