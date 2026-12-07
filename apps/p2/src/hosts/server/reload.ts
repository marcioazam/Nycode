// What a plugin reload reports: the rebuild's outcome per plugin (applied, removed, failed, refused) and a bundle
// build's failure as failed facets.
import { relative, resolve, sep } from "node:path";
import type { RolloutResult } from "@nycode/chord/plugins";
import type { PluginOutcome } from "../../runtime/server/server.ts";
import type { P2Plugins } from "../plugins.ts";
import { errorText } from "./logging.ts";

/** What a rebuild did: stopped at failed builds, or rolled out (its build, the rollout, the plugins it changed). */
export type Rebuilt =
	| {
			readonly kind: "failed";
			readonly failed: readonly { plugin: string; kind: string; errors: readonly string[] }[];
	  }
	| {
			readonly kind: "rolled";
			readonly built: Awaited<ReturnType<P2Plugins["plugins"]["build"]>>;
			readonly result: RolloutResult;
			readonly changed: readonly string[];
	  };

/** A rollout's outcome per plugin: applied, removed, or failed with the hosts' errors. */
export function rolledOutcomes(rebuilt: Extract<Rebuilt, { kind: "rolled" }>): PluginOutcome[] {
	const hostFailures = new Map<string, string[]>();
	const fail = (plugin: string, text: string) => hostFailures.set(plugin, [...(hostFailures.get(plugin) ?? []), text]);
	for (const step of rebuilt.result.steps)
		for (const each of step.hosts) {
			if (each.kind === "reloaded")
				for (const { plugin, error } of each.report.failed) fail(plugin, `${each.host}: ${errorText(error)}`);
			else if (each.kind === "failed")
				for (const plugin of rebuilt.changed) fail(plugin, `${each.host}: ${errorText(each.error)}`);
		}
	return [
		...Object.keys(rebuilt.built.plugins).map((plugin) => {
			const errors = hostFailures.get(plugin);
			return errors ? { plugin, outcome: "failed" as const, errors } : { plugin, outcome: "applied" as const };
		}),
		...rebuilt.built.removed.map((plugin) => ({ plugin, outcome: "removed" as const })),
	];
}

/** A bundle build's failure as failed facets: esbuild's errors with their files and lines, by plugin where it can tell. */
export function bundleFailures(
	error: unknown,
	roots: readonly string[],
	app: string,
): { plugin: string; kind: string; errors: string[] }[] {
	// esbuild's build failure (its `errors`); anything else is one message.
	const messages = (
		error as { errors?: { text: string; location?: { file: string; line: number; column: number } | null }[] }
	).errors;
	if (!Array.isArray(messages)) return [{ plugin: "bundle", kind: "web", errors: [errorText(error)] }];
	const byPlugin = new Map<string, string[]>();
	for (const { text, location } of messages) {
		const file = location ? resolve(app, location.file) : undefined;
		const root = roots.find((each) => file?.startsWith(`${each}${sep}`));
		// A plugin's file is named from its root (`counter/web.tsx`), as the plugin tools name it.
		const path = file && root ? relative(root, file) : location?.file;
		const plugin = path && root ? (path.split(sep)[0] ?? "bundle") : "bundle";
		const where = location ? `${path}:${location.line}:${location.column}: ` : "";
		byPlugin.set(plugin, [...(byPlugin.get(plugin) ?? []), `${where}${text}`]);
	}
	return [...byPlugin].map(([plugin, errors]) => ({ plugin, kind: "web", errors }));
}
