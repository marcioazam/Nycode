import { type GetPromptResult, mcpNamespace, type Prompt } from "@nycode/mcp";
import type { ExtensionAPI, ExtensionCommandContext } from "../../../core/extensions/types.ts";

export function promptCommandNames(server: string, promptName: string): [string, string] {
	const safePrompt = promptName.replace(/\s+/g, "-");
	return [`${server}:${safePrompt}`, `${mcpNamespace(server)}__${safePrompt}`];
}

/**
 * Parse slash-command arguments into prompt arguments.
 * Supports `key=value` / `key="value with spaces"` pairs as well as positional tokens
 * mapped to `prompt.arguments` order.
 */
export function parsePromptCommandArgs(rawArgs: string, prompt: Prompt): Record<string, string> {
	const trimmed = rawArgs.trim();
	if (!trimmed) return {};
	const tokens: string[] = [];
	const tokenRe = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|(\S+)/g;
	for (const match of trimmed.matchAll(tokenRe)) {
		tokens.push(match[1] ?? match[2] ?? match[3] ?? "");
	}

	const result: Record<string, string> = {};
	const positional: string[] = [];
	for (const token of tokens) {
		const eq = token.indexOf("=");
		if (eq > 0 && /^[a-zA-Z0-9_-]+$/.test(token.slice(0, eq))) {
			result[token.slice(0, eq)] = token.slice(eq + 1);
		} else {
			positional.push(token);
		}
	}

	const argDefs = prompt.arguments ?? [];
	let posIndex = 0;
	for (const def of argDefs) {
		if (posIndex >= positional.length) break;
		if (!(def.name in result)) {
			result[def.name] = positional[posIndex++]!;
		}
	}
	return result;
}

export function formatPromptMessages(result: GetPromptResult): string {
	const parts: string[] = [];
	for (const msg of result.messages) {
		const block = msg.content;
		if (block.type === "text") {
			parts.push(block.text);
		} else if (block.type === "resource" && "text" in block.resource) {
			parts.push(block.resource.text);
		} else if (block.type === "resource_link") {
			parts.push(`[resource: ${block.uri}]`);
		}
	}
	return parts.join("\n\n").trim();
}

export type PromptFetcher = (name: string, args: Record<string, string>) => Promise<GetPromptResult>;

interface ActivePromptEntry {
	server: string;
	prompt: Prompt;
	fetch: PromptFetcher;
}

/**
 * Dynamically exposes MCP Prompts as slash commands `/<server>:<prompt>` and
 * `/mcp__<server>__<prompt>` with argument completions and `prompts/list_changed` refresh.
 */
export class McpPromptRegistry {
	private readonly serverCommands = new Map<string, Set<string>>();
	private readonly activeByCommand = new Map<string, ActivePromptEntry>();
	private readonly registeredOnce = new Set<string>();

	sync(serverName: string, prompts: readonly Prompt[], fetchPrompt: PromptFetcher, nycode: ExtensionAPI): string[] {
		const previous = this.serverCommands.get(serverName) ?? new Set<string>();
		const next = new Set<string>();

		for (const prompt of prompts) {
			const names = promptCommandNames(serverName, prompt.name);
			for (const cmdName of names) {
				next.add(cmdName);
				this.activeByCommand.set(cmdName, { server: serverName, prompt, fetch: fetchPrompt });
				if (!this.registeredOnce.has(cmdName)) {
					this.registeredOnce.add(cmdName);
					nycode.registerCommand(cmdName, {
						description: prompt.description?.trim() || `MCP prompt ${serverName}/${prompt.name}`,
						getArgumentCompletions: (prefix: string) => {
							const entry = this.activeByCommand.get(cmdName);
							const argDefs = entry?.prompt.arguments ?? [];
							if (argDefs.length === 0) return null;
							const lastToken = prefix.split(/\s+/).at(-1) ?? "";
							const items = argDefs
								.filter((arg) => !prefix.includes(`${arg.name}=`) && arg.name.startsWith(lastToken))
								.map((arg) => ({
									value: `${arg.name}=`,
									label: arg.required ? `${arg.name}*` : arg.name,
									description: arg.description,
								}));
							return items.length > 0 ? items : null;
						},
						handler: async (args: string, ctx: ExtensionCommandContext) => {
							const entry = this.activeByCommand.get(cmdName);
							if (!entry) {
								ctx.ui.notify(`MCP prompt "/${cmdName}" is no longer available.`, "warning");
								return;
							}
							const parsedArgs = parsePromptCommandArgs(args, entry.prompt);
							const missing = (entry.prompt.arguments ?? [])
								.filter((arg) => arg.required && !parsedArgs[arg.name])
								.map((arg) => arg.name);
							if (missing.length > 0) {
								ctx.ui.notify(`Missing required arguments for /${cmdName}: ${missing.join(", ")}`, "error");
								return;
							}
							try {
								const result = await entry.fetch(entry.prompt.name, parsedArgs);
								const text = formatPromptMessages(result);
								if (!text) {
									ctx.ui.notify(`MCP prompt "/${cmdName}" returned no text.`, "info");
									return;
								}
								nycode.sendUserMessage(text);
							} catch (err) {
								ctx.ui.notify(
									`MCP prompt "/${cmdName}" failed: ${err instanceof Error ? err.message : String(err)}`,
									"error",
								);
							}
						},
					});
				}
			}
		}

		for (const stale of previous) {
			if (!next.has(stale)) {
				this.activeByCommand.delete(stale);
				this.tryUnregister(nycode, stale);
			}
		}
		this.serverCommands.set(serverName, next);
		return [...next];
	}

	clearServer(serverName: string, nycode: ExtensionAPI): void {
		const previous = this.serverCommands.get(serverName);
		if (!previous) return;
		for (const cmdName of previous) {
			this.activeByCommand.delete(cmdName);
			this.tryUnregister(nycode, cmdName);
		}
		this.serverCommands.delete(serverName);
	}

	private tryUnregister(nycode: ExtensionAPI, name: string): void {
		const ext = nycode as unknown as { unregisterCommand?: (cmd: string) => void };
		if (typeof ext.unregisterCommand === "function") {
			ext.unregisterCommand(name);
			this.registeredOnce.delete(name);
		}
	}
}
