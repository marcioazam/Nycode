/** /plugin e /plugins: gerencia pacotes (settings.packages) e plugins de marketplace via `core/plugins/cli.ts`. */
import type { ExtensionAPI, ExtensionCommandContext } from "../../../../core/extensions/types.ts";
import { runPluginCli } from "../../../../core/plugins/cli.ts";
import { type Opener, readSettings, realOpener, removePackage } from "./store.ts";

type Ctx = Pick<ExtensionCommandContext, "ui" | "cwd">;
const label = (p: unknown): string =>
	typeof p === "string" ? p : String((p as { source?: unknown } | null)?.source ?? "?");

const MARKETPLACE_SUBCOMMANDS = new Set([
	"install",
	"uninstall",
	"update",
	"validate",
	"details",
	"prune",
	"configure",
]);

export async function pluginCommand(args: string, ctx: Ctx, open: Opener = realOpener): Promise<void> {
	const tokens = args.trim().split(/\s+/).filter(Boolean);
	const [sub = "list", ...rest] = tokens;

	if (sub === "list") {
		const cur = await readSettings(open, ctx.cwd);
		if (!cur.ok) return ctx.ui.notify(cur.error, "error");
		const list = Array.isArray(cur.data.packages) ? cur.data.packages : [];
		const marketplaceResult = await runPluginCli(["list"], { cwd: ctx.cwd });
		const pkgBlock = list.length
			? `Pacotes (${list.length}):\n${list.map((p) => `  ${label(p)}`).join("\n")}`
			: "Nenhum pacote configurado.";
		const combined =
			marketplaceResult.exitCode === 0 && marketplaceResult.output !== "No plugins installed."
				? `${pkgBlock}\n${marketplaceResult.output}`
				: pkgBlock;
		return ctx.ui.notify(combined, "info");
	}

	if (sub === "remove" && rest.length === 1) {
		const r = await removePackage(open, ctx.cwd, rest[0]!);
		if (!r.ok) return ctx.ui.notify(r.error, "error");
		return ctx.ui.notify(
			r.removed ? `Removido de settings: ${rest[0]}. Rode /reload.` : `Pacote "${rest[0]}" não está em settings.`,
			r.removed ? "info" : "warning",
		);
	}

	if (sub === "add") {
		return ctx.ui.notify(
			"Instalar pacotes de terceiros não é feito por este comando: vete o pacote (skill presente-de-grego) e use `nycode install <fonte>` fora da sessão.",
			"error",
		);
	}

	if (MARKETPLACE_SUBCOMMANDS.has(sub)) {
		const res = await runPluginCli(tokens, { cwd: ctx.cwd });
		if (res.exitCode !== 0) {
			return ctx.ui.notify(res.error || res.output || "Falha ao executar /plugin", "error");
		}
		return ctx.ui.notify(res.output, "info");
	}

	ctx.ui.notify(
		"Uso: /plugin [list|install|uninstall|update|validate|details|prune|configure|remove <fonte>]",
		"error",
	);
}

export function registerPlugin(nycode: ExtensionAPI, open?: Opener): void {
	for (const n of ["plugin", "plugins"])
		nycode.registerCommand(n, {
			description:
				"Gerencia pacotes e plugins de marketplace (install|uninstall|update|validate|list|details|prune|configure)",
			handler: (a, ctx) => pluginCommand(a, ctx, open),
		});
}
