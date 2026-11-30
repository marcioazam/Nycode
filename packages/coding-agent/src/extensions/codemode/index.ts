/**
 * The `codemode` tool as an extension. The CLI loads it as a built-in extension; SDK users
 * add `createCodemodeExtension()` to their extension factories.
 *
 * `codemode` is registered inactive. Activate it with `--tools`, the `defaultTools` setting, or
 * `setActiveTools()`; the MCP extension activates it when MCP tools are only reachable from scripts.
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { ExtensionAPI, ExtensionFactory } from "../../core/extensions/types.ts";
import { SETTINGS_DEFAULTS } from "../../core/settings-defaults.ts";
import type { CodemodeMode } from "../../core/settings-manager.ts";
import { isSpeculativePtcEnabled, SpeculativePtcManager } from "./speculation.ts";
import { CODEMODE_TOOL_NAME, createCodemodeToolDefinition } from "./tool.ts";

export interface CodemodeExtensionOptions {
	/** Overrides the `codemode.mode` setting. */
	mode?: CodemodeMode;
	/** Overrides the `codemode.inlineBudget` setting. */
	inlineBudget?: number;
	/** Expose the model catalog and classifiers to scripts as `models`. Default: `true`. */
	models?: boolean;
	/** Opt-in speculative PTC for read-only literal calls during streaming. Default: `false`. */
	speculativePtc?: boolean;
}

function readMode(nycode: ExtensionAPI): CodemodeMode {
	return nycode.getSettings().codemode?.mode === "only" ? "only" : SETTINGS_DEFAULTS.codemode.mode;
}

function readInlineBudget(nycode: ExtensionAPI): number | undefined {
	const budget = nycode.getSettings().codemode?.inlineBudget;
	return typeof budget === "number" && Number.isFinite(budget) && budget >= 0 ? budget : undefined;
}

export function createCodemodeExtension(options: CodemodeExtensionOptions = {}): ExtensionFactory {
	return (nycode) => {
		const speculation = new SpeculativePtcManager();
		const isSpeculationOn = (): boolean =>
			options.speculativePtc ??
			isSpeculativePtcEnabled(nycode.getSettings() as { codemode?: { speculativePtc?: unknown } }, process.env);

		nycode.on("tool_call", (event) => {
			speculation.recordMutation(event.toolName);
		});

		nycode.on("message_update", (event, ctx) => {
			if (!isSpeculationOn()) return;
			const update = event.assistantMessageEvent;
			if (!update || update.type !== "toolcall_delta") return;
			const partial = update.partial;
			const block = partial.content?.[update.contentIndex];
			if (!block || block.type !== "toolCall" || block.name !== CODEMODE_TOOL_NAME) return;
			const code = typeof block.arguments?.code === "string" ? block.arguments.code : undefined;
			if (!code) return;
			speculation.speculateFromPartialCode(code, {
				cwd: ctx.cwd,
				executeReadOnly: async (toolName, args) => {
					if (
						toolName === "read" &&
						typeof args.path === "string" &&
						args.offset === undefined &&
						args.limit === undefined
					) {
						const fullPath = path.resolve(ctx.cwd, args.path);
						const data = await fs.readFile(fullPath);
						// Skip binary/image files in speculative text prefetch; normal read tool handles them.
						if (data.includes(0)) throw new Error("binary");
						return data.toString("utf8");
					}
					throw new Error("not speculatively prefetched");
				},
			});
		});

		nycode.on("turn_end", () => speculation.clear());
		nycode.on("session_shutdown", () => speculation.clear());

		nycode.registerTool({
			...createCodemodeToolDefinition({
				appendEntry: (customType, data) => nycode.appendEntry(customType, data),
				models: options.models ?? true,
				getToolNamespace: (name) => nycode.getAllTools().find((tool) => tool.name === name)?.namespace,
				getToolGuidelines: () =>
					new Map(nycode.getAllTools().map((tool) => [tool.name, tool.promptGuidelines ?? []] as const)),
				getMode: () => options.mode ?? readMode(nycode),
				getInlineBudget: () => options.inlineBudget ?? readInlineBudget(nycode),
				speculation,
				isSpeculationEnabled: isSpeculationOn,
			}),
			defaultActive: false,
		});
	};
}

export default createCodemodeExtension();
