/**
 * Claude Commands Extension
 *
 * Registers Claude Code's custom slash commands with nycode directly, rather than
 * handing `.claude/commands` to nycode's prompt-template loader. Owning registration
 * is what makes the rest of Claude's command contract reachable: `$ARGUMENTS` and
 * positional substitution, `` !`cmd` `` bash output, `@file` inlining, subdirectory
 * commands (named by file name alone, as Claude documents; subdirectories only
 * organize the files), and the
 * `allowed-tools`, `argument-hint` and `model` frontmatter (`model` switches the
 * session model for the command's run via `nycode.setModel`, restored on agent_end).
 * `shell: powershell` runs a command's injected spans through PowerShell when a
 * pwsh binary is installed, falling back to the default shell path so the command
 * still works without one: /bin/sh on POSIX, Git Bash on Windows.
 *
 * Commands are also exposed to the model through a `slash_command` tool
 * (Claude's SlashCommand tool), listing every discovered command whose file
 * does not set `disable-model-invocation: true`. Only the command files this
 * extension discovers are listed: nycode built-ins and nycode's own UI commands
 * are user surfaces, not model surfaces. The model path is expansion only: the
 * expanded body comes back as the tool result (sendUserMessage would spawn a
 * second turn), `allowed-tools`/`disallowed-tools`/`model:` are not applied
 * (applying them from inside a tool call would narrow the running batch and
 * scope unrelated parallel tool calls, and the agent_end restore would lift
 * the grant before the next model step could rely on it), and `!` spans are
 * never executed on the model's demand: nycode has no permission engine to gate
 * repo-authored shell, so each span is replaced with Claude's
 * "[shell command execution disabled by policy]" placeholder. The same
 * placeholder is applied on every path when the `disableSkillShellExecution`
 * settings key is set (user settings always, project settings when trusted,
 * managed-settings.json as policy).
 *
 * A project command body is repository-controlled text that can run shell
 * commands and read files, so project commands load only once the project is
 * approved. That closes the "skills / commands are not trust-gated" limitation
 * for commands; skills.ts gates project skills on the same approval.
 *
 * Docs: https://code.claude.com/docs/en/slash-commands.md
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Type } from "typebox";
import type { ExtensionAPI, ExtensionCommandContext } from "../../core/extensions/types.ts";
import { type DiscoveredCommand, type ParsedCommand, parseCommandFile } from "../_shared/commands/command-file.ts";
import { createToolScopeController } from "../_shared/commands/tool-scope.ts";
import { createTurnOverride } from "../_shared/commands/turn-override.ts";
import { isProjectApproved } from "../_shared/project/project-approval.ts";
import { installedPlugins } from "../_shared/settings/plugins.ts";
import { errorMessage, parseNumericEnv } from "../_shared/util/values.ts";
import { capForContext } from "../_shared/web/output-guard.ts";
import {
	type CommandPlugin,
	collectCommands,
	commandDirs,
	commandVars,
	expandCommand,
	pluginCommands,
	shellExecutionDisabled,
	type VarContext,
} from "./expand.ts";
import { type ModelLike, resolveCommandModel } from "./scope.ts";

export interface SlashCommandEntry {
	name: string;
	description: string;
	argumentHint?: string;
	/** `when_to_use:` trigger text, appended to this entry's line in the tool listing. */
	whenToUse?: string;
}

/** One listed command's cap inside the tool description, as Claude cuts an
 * oversized description rather than dropping the command. */
const ENTRY_CHAR_CAP = 1536;

/** Claude's default character budget for the SlashCommand tool description. */
const DEFAULT_TOOL_CHAR_BUDGET = 15_000;

/** The description budget: SLASH_COMMAND_TOOL_CHAR_BUDGET when set, else about
 * 1% of the model's context window (1% of the tokens at ~4 characters per token
 * is window / 25), else Claude's documented default. */
export function slashCommandBudget(
	contextWindow: number | undefined,
	env: Record<string, string | undefined> = process.env,
): number {
	const override = parseNumericEnv(env.SLASH_COMMAND_TOOL_CHAR_BUDGET);
	if (override !== undefined && Number.isInteger(override) && override > 0) return override;
	if (contextWindow && contextWindow > 0) return Math.floor(contextWindow / 25);
	return DEFAULT_TOOL_CHAR_BUDGET;
}

/** The slash_command tool description: usage framing plus the budgeted command
 * list, each entry `/name - description (argument-hint)`. */
export function slashCommandToolDescription(commands: SlashCommandEntry[], budget: number): string {
	// Claude: "The listing always contains every skill name"; the budget shortens
	// descriptions (later entries lose theirs first), never drops a name, so an
	// omitted-but-invocable command can no longer contradict the listing.
	const lines = commands.map((command) => `/${command.name}`);
	let used = lines.reduce((total, line) => total + line.length + 1, 0);
	for (const [index, command] of commands.entries()) {
		const hintSuffix = command.argumentHint ? ` (${command.argumentHint})` : "";
		// when_to_use is model-facing trigger text, appended after the description and before
		// the argument hint; it shares the per-entry cap and never reaches the user surface.
		const whenSuffix = command.whenToUse ? ` ${command.whenToUse}` : "";
		const entry = `/${command.name} - ${command.description}${whenSuffix}${hintSuffix}`.slice(0, ENTRY_CHAR_CAP);
		const growth = entry.length - lines[index].length;
		if (used + growth > budget) continue;
		used += growth;
		lines[index] = entry;
	}
	return [
		"Execute a custom slash command on the user's behalf. The command expands to instructions for you to follow in this conversation.",
		"",
		"Available commands:",
		...lines,
	].join("\n");
}

/** A slash_command tool input split into the command name and its arguments, with the
 * leading slash optional. */
function splitCommandLine(input: string): { name: string; args: string } {
	const line = input.trim().replace(/^\//, "");
	const space = line.search(/\s/);
	const name = space === -1 ? line : line.slice(0, space);
	const args = space === -1 ? "" : line.slice(space + 1).trim();
	return { name, args };
}

export default function commandsExtension(nycode: ExtensionAPI) {
	const registered = new Set<string>();
	/** Patch local (commands-print.patch): quem espera o próximo agent_settled (nycode -p / --mode json). */
	const settledWaiters: Array<() => void> = [];
	/** Every command file discovered for the current session, by name, for the
	 * slash_command tool to resolve against. Rebuilt on each session_start (a resume,
	 * fork, or new session can land on a different project) so the model never resolves
	 * a command left over from a previous project's session. Kept fresh even for names
	 * already registered. */
	const discovered = new Map<string, DiscoveredCommand>();
	/** nycode has no unregister, so the slash_command tool registers once per process. */
	let toolRegistered = false;
	/** The session_start approval decision, reused for per-invocation settings reads. */
	let projectApproved = false;
	const toolScope = createToolScopeController(nycode, "command", { autoLiftOnSettled: false });
	/** The session model to restore after a command's `model:` override drove its run,
	 * captured once per turn so a second command restores the original session model. */
	const modelOverride = createTurnOverride<ModelLike>({
		// setModel can reject (e.g. auth resolution fails), and a floated rejection would
		// escape as unhandled; surface it as a no-op instead of leaving the session silently
		// on the command's override model.
		set: async (model) => {
			// A refused switch leaves the turn on the session model rather than the one the
			// command named, and the reply gives no sign of it, so the refusal is reported. The
			// promise never rejects, so a caller that does not await it (agent_settled) cannot
			// float a rejection; the shutdown handler awaits it so the exit cannot outrun it.
			try {
				await nycode.setModel(model as Parameters<typeof nycode.setModel>[0]);
			} catch (error) {
				console.warn(
					`nycode-commands: could not switch to ${typeof model === "object" && model !== null && "id" in model ? String((model as { id: unknown }).id) : String(model)}: ${errorMessage(error)}`,
				);
			}
		},
	});
	/** The thinking level to restore after a command's `effort:` override drove its run,
	 * captured once per turn the same way. */
	const effortOverride = createTurnOverride<string>({
		set: (level) => nycode.setThinkingLevel(level as Parameters<typeof nycode.setThinkingLevel>[0]),
	});

	// Claude's contract is "the grant clears when you send your next message", and
	// nycode's turn_end fires after every assistant step: restoring there stripped a
	// multi-step command's tool and model scoping as soon as its first tool batch
	// came back. agent_end is not the end either: it fires once per agent loop, ahead
	// of an automatic retry, an auto-compaction-and-retry, or a Stop-hook continuation,
	// so restoring there lifts the scoping before that continued run executes.
	// agent_settled fires exactly once, after the run has fully settled and no such
	// continuation remains, which is the grant's true clearing point.
	nycode.on("agent_settled", () => {
		for (const resolve of settledWaiters.splice(0)) resolve();
		void modelOverride.settle();
		void effortOverride.settle();
		toolScope.lift();
	});

	// agent_settled never fires when nycode is quit mid-run (double Ctrl+C, Ctrl+D, a closed
	// terminal, SIGTERM), and the switch is already in the transcript: `nycode -c` resumed on the
	// command's override model at its raised level. A run that settled has nothing armed, so
	// this restores nothing twice.
	nycode.on("session_shutdown", async () => {
		await modelOverride.settle();
		await effortOverride.settle();
	});

	/** Claude's `model:` frontmatter overrides the model for this run only, then the
	 * session model resumes; restore happens on agent_settled like the tool-set restore.
	 * Applied before sendUserMessage so the run it drives happens on the new model. */
	async function applyModelOverride(parsed: ParsedCommand, varCtx: VarContext): Promise<void> {
		const target = resolveCommandModel(parsed.model, varCtx.modelRegistry?.getAvailable() ?? []);
		const prior = varCtx.model;
		if (target && prior && target.id !== prior.id) {
			const switched = await nycode.setModel(target as Parameters<typeof nycode.setModel>[0]);
			if (switched !== false) modelOverride.arm(prior);
		}
	}

	/** Claude's `effort:` frontmatter overrides the thinking level for this run only, then
	 * the session level resumes; restore happens on agent_settled like the model restore.
	 * Applied before sendUserMessage so the run it drives happens at the new level. Only the
	 * first override in a turn records the restore target, so a second command restores to
	 * the original session level rather than the first command's override (as the model override). */
	function applyEffortOverride(parsed: ParsedCommand, varCtx: VarContext): void {
		const target = parsed.effort;
		const prior = varCtx.thinkingLevel;
		if (target && prior && target !== prior) {
			nycode.setThinkingLevel(target as Parameters<typeof nycode.setThinkingLevel>[0]);
			effortOverride.arm(prior);
		}
	}

	async function runCommand(
		parsed: ParsedCommand,
		args: string,
		ctx: ExtensionCommandContext,
		filePath: string,
		plugin?: CommandPlugin,
	): Promise<void> {
		const varCtx = ctx as unknown as VarContext;
		const vars = commandVars(ctx, filePath, plugin);

		let expanded: string;
		try {
			expanded = await expandCommand(nycode, parsed, args, ctx, filePath, plugin, {
				allowShell: !shellExecutionDisabled(ctx.cwd, os.homedir(), projectApproved),
			});
		} catch (error) {
			// A failed injected command aborts the invocation; the model never sees a
			// half-expanded body. The notify carries Claude's failure message format.
			ctx.ui.notify(errorMessage(error), "error");
			// Patch local (commands-print.patch): sem UI o notify some e o `nycode -p` saía 0 sem dizer nada.
			if (!ctx.hasUI) {
				process.stderr.write(`${path.basename(filePath, ".md")}: ${errorMessage(error)}\n`);
				process.exitCode = 1;
			}
			return;
		}

		// allowed-tools restricts the run the command drives, and the previous set is
		// restored when that run ends. Restoring inline does not work: sendUserMessage is
		// fire-and-forget, so the restore would land before the agent ever read the tool
		// list, leaving the command running with everything enabled.
		// A command invoked while the agent is streaming must not narrow the in-flight run's
		// tools or switch its model (that would corrupt a run it does not own), and a bare
		// sendUserMessage throws mid-stream and would be silently dropped. Queue it as a
		// follow-up through nycode's own queue, which is abort-aware and shown to the user; its
		// frontmatter scoping is not applied in that case, since it cannot land on a run that
		// has not started yet.
		if (!ctx.isIdle()) {
			nycode.sendUserMessage(expanded, { deliverAs: "followUp" });
			return;
		}
		let dispatched = false;
		try {
			toolScope.apply(parsed, vars);
			await applyModelOverride(parsed, varCtx);
			applyEffortOverride(parsed, varCtx);
			if (ctx.hasUI) {
				nycode.sendUserMessage(expanded);
				dispatched = true;
				return;
			}
			// No `nycode -p` e no `--mode json` o
			// session.prompt() volta quando este handler volta, e o print mode descartava o runtime antes de a execução
			// iniciada pelo sendUserMessage começar ("turn_end could not resolve...", ctx stale). Sem UI, o handler
			// espera essa execução assentar; se ela não começar em 60 s (o prompt falhou antes), segue.
			let resolveSettled: (() => void) | undefined;
			const settled = new Promise<void>((resolve) => {
				resolveSettled = resolve;
				settledWaiters.push(resolve);
			});
			try {
				nycode.sendUserMessage(expanded);
			} catch (error) {
				const idx = resolveSettled ? settledWaiters.indexOf(resolveSettled) : -1;
				if (idx !== -1) settledWaiters.splice(idx, 1);
				throw error;
			}
			dispatched = true;
			const started = (async () => {
				for (let waited = 0; waited < 60_000; waited += 50) {
					if (!ctx.isIdle()) return true;
					await new Promise((resolve) => setTimeout(resolve, 50));
				}
				return false;
			})();
			if (await Promise.race([settled.then(() => false), started])) await settled;
		} finally {
			if (!dispatched) {
				toolScope.lift();
				try {
					await effortOverride.settle();
				} finally {
					await modelOverride.settle();
				}
			}
		}
	}

	function registerUserCommand(command: DiscoveredCommand, parsed: ParsedCommand): void {
		// nycode has no unregister, so a command already registered this process keeps its
		// original file binding; re-registering would only add a numbered duplicate.
		if (registered.has(command.name)) return;
		registered.add(command.name);
		nycode.registerCommand(command.name, {
			description: parsed.argumentHint ? `${parsed.description} ${parsed.argumentHint}` : parsed.description,
			handler: async (args, commandCtx) => {
				// Re-read on invocation so an edited command file takes effect without a reload.
				let current = parsed;
				try {
					current = parseCommandFile(fs.readFileSync(command.filePath, "utf-8"));
				} catch {
					// fall back to what was parsed at registration
				}
				await runCommand(current, args, commandCtx, command.filePath, command.plugin);
			},
		});
	}

	nycode.on("session_start", async (_event, ctx) => {
		// nycode's CLI builds a fresh extension instance per session replacement; only RPC mode can
		// reuse one across sessions. A mid-turn /new there fires session_start on
		// the same instance while a command's per-run scoping is still pending (its agent_settled
		// never came). Carrying that into the next session would restore an unrelated tool set,
		// bash/path scope, model, or effort onto it, so drop the pending state here. Drop only:
		// no setActiveTools/setModel/setThinkingLevel, since the new session owns its own state.
		toolScope.reset();
		modelOverride.reset();
		effortOverride.reset();
		const trusted = await isProjectApproved(ctx);
		projectApproved = trusted;
		// A resume/fork/new session can switch projects in-process. nycode cannot unregister a
		// command or re-describe the slash_command tool, so a name registered in an earlier
		// project keeps its user-path binding and the tool description stays frozen at the
		// first session's list; that is a nycode limitation. What must not persist is the map
		// the model resolves against, so it is rebuilt from scratch here: a stale command
		// from a previous project resolves to "unknown" rather than being expanded.
		discovered.clear();
		// Plugins are user-installed and enabled by user settings; a checked-out repo
		// must not silently flip which code-bearing plugins run, so enablement is
		// user-scoped and never reads the project settings chain (see installedPlugins).
		const plugins = pluginCommands(installedPlugins(os.homedir()));
		const invocable: SlashCommandEntry[] = [];
		for (const command of [...collectCommands(commandDirs(ctx.cwd, trusted)), ...plugins]) {
			let parsed: ParsedCommand;
			try {
				parsed = parseCommandFile(fs.readFileSync(command.filePath, "utf-8"));
			} catch (error) {
				// An unreadable file must not take down session start, but the command is then
				// absent from /help and unresolvable by the model, which looks like one that was
				// never written.
				console.warn(`nycode-commands: ignoring ${command.filePath}: ${errorMessage(error)}`);
				continue;
			}
			discovered.set(command.name, command);
			// A user-only command stays off the tool description; it is still in the
			// map so a model attempt gets the explicit refusal, not "unknown command".
			if (!parsed.disableModelInvocation)
				invocable.push({
					name: command.name,
					description: parsed.description,
					argumentHint: parsed.argumentHint,
					whenToUse: parsed.whenToUse,
				});
			// user-invocable:false is the inverse of disable-model-invocation: the command is
			// hidden from the user slash-command surface but stays in `discovered` and the tool
			// description above, so the model can still run it through the slash_command tool.
			if (!parsed.userInvocable) continue;
			registerUserCommand(command, parsed);
		}

		// Claude's SlashCommand tool, registered only when there is something for the
		// model to call: an empty tool would spend context saying "nothing available".
		if (toolRegistered || invocable.length === 0) return;
		toolRegistered = true;
		nycode.registerTool({
			name: "slash_command",
			label: "SlashCommand",
			description: slashCommandToolDescription(
				invocable,
				slashCommandBudget((ctx as unknown as VarContext).model?.contextWindow),
			),
			parameters: Type.Object({
				command: Type.String({ description: 'The command to run with args, e.g. "/deploy staging"' }),
			}),
			async execute(_toolCallId, params, _signal, _onUpdate, execCtx) {
				const { name, args } = splitCommandLine(params.command);
				// nycode marks a tool result as an error only when execute() throws, so the
				// failure paths below throw rather than return.
				const command = discovered.get(name);
				if (!name || !command)
					throw new Error(
						`Unknown command: /${name || params.command}. Only the custom commands listed in the slash_command tool description can be run.`,
					);
				// Live-edit parity with the user path: re-read on every invocation, so a
				// just-added disable-model-invocation takes effect immediately too.
				let current: ParsedCommand;
				try {
					current = parseCommandFile(fs.readFileSync(command.filePath, "utf-8"));
				} catch {
					throw new Error(`/${name}: the command file could not be read (${command.filePath}).`);
				}
				if (current.disableModelInvocation) {
					throw new Error(
						`/${name} is user-only (disable-model-invocation: true) and was not run. Do not reproduce this command's steps or try to achieve its effect another way; only the user can invoke it.`,
					);
				}
				// Expansion only, never sendUserMessage (that would spawn a second turn):
				// the tool result is the channel, and frontmatter scoping stays user-path
				// territory (see the header).
				const expanded = await expandCommand(nycode, current, args, execCtx, command.filePath, command.plugin, {
					allowShell: false,
				});
				// Cap the tool result: a command body can inline an arbitrarily large @file, and
				// an uncapped tool result overflows the model's context (every other nycode tool
				// routes its output through capForContext). The user-invoked path stays uncapped.
				return {
					content: [
						{ type: "text" as const, text: capForContext(`Contents of /${name} (expanded):\n\n${expanded}`) },
					],
					details: {},
				};
			},
		});
	});
}
