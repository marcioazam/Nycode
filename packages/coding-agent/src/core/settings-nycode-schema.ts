// Schemas of the nycode settings blocks (docs/migration/nycode-core/02-arquitetura-alvo.md section 5).
// The keys only exist, validate and are read here; the extensions that consume them arrive in later phases.
import { type Static, Type } from "typebox";
import { SETTINGS_DEFAULTS } from "./settings-defaults.ts";

const flag = (description: string, fallback: boolean) =>
	Type.Optional(Type.Boolean({ description, default: fallback }));

const PermissionsSettingsSchema = Type.Object({
	bypass: Type.Optional(
		Type.Boolean({
			description:
				"Auto-approve the permission prompts of the permission engine; deny rules still apply. Global setting only. NYCODE_BYPASS_PERMISSIONS and --bypass/--safe take precedence.",
			default: SETTINGS_DEFAULTS.permissions.bypass,
		}),
	),
	engine: Type.Optional(
		Type.Literal("native", {
			description:
				'Who decides the permission of each tool call: "native" (the TypeScript engine; the only one). Any other value, the removed "script" included, denies every tool call. Global setting only.',
			default: SETTINGS_DEFAULTS.permissions.engine,
		}),
	),
});

const SandboxSettingsSchema = Type.Object({
	mode: Type.Optional(
		Type.Union([Type.Literal("off"), Type.Literal("workspace-write")], {
			description:
				'OS kernel sandbox for local bash commands ("bwrap" on Linux, "sandbox-exec" on macOS). NYCODE_SANDBOX_MODE takes precedence.',
			default: SETTINGS_DEFAULTS.sandbox.mode,
		}),
	),
	writableRoots: Type.Optional(
		Type.Array(Type.String(), {
			description:
				"Additional writable directory roots when sandbox.mode is workspace-write (symbolic links are rejected).",
			default: SETTINGS_DEFAULTS.sandbox.writableRoots,
		}),
	),
	allowNetwork: flag(
		"Allow outbound network access inside the OS sandbox when mode is workspace-write. NYCODE_SANDBOX_ALLOW_NETWORK takes precedence.",
		SETTINGS_DEFAULTS.sandbox.allowNetwork,
	),
});

const HarnessSettingsSchema = Type.Object({
	effortSandwich: Type.Optional(
		Type.Object({
			enabled: flag(
				"High thinking on the first turns of a top-level headless run. NYCODE_EFFORT_SANDWICH takes precedence.",
				SETTINGS_DEFAULTS.harness.effortSandwich.enabled,
			),
			turns: Type.Optional(
				Type.Integer({
					minimum: 1,
					description: "Turns that use high thinking. NYCODE_EFFORT_SANDWICH_TURNS takes precedence.",
					default: SETTINGS_DEFAULTS.harness.effortSandwich.turns,
				}),
			),
		}),
	),
	headless: Type.Optional(
		Type.Object({
			lean: flag("Lean prompt and tools in top-level headless runs. NYCODE_HEADLESS_LEAN takes precedence.", true),
			trim: flag("Trim docs and tool schemas in headless runs. NYCODE_HEADLESS_TRIM takes precedence.", true),
			tools: Type.Optional(
				Type.Union([Type.Literal("lean"), Type.Literal("all")], {
					description: '"all" keeps subagent, memory, lsp and todo tools. NYCODE_HEADLESS_TOOLS takes precedence.',
					default: SETTINGS_DEFAULTS.harness.headless.tools,
				}),
			),
			floor: flag("Add the headless instruction floor. NYCODE_HEADLESS_FLOOR takes precedence.", true),
		}),
	),
	prefixCache1h: Type.Optional(
		Type.Union([Type.Boolean(), Type.Literal("auto")], {
			description:
				'One-hour prompt-prefix cache TTL. "auto" enables it in interactive sessions only. NYCODE_PREFIX_CACHE_1H takes precedence.',
			default: SETTINGS_DEFAULTS.harness.prefixCache1h,
		}),
	),
	autoResume: flag("Resume a turn cut short by a transient failure. NYCODE_AUTO_RESUME takes precedence.", true),
	completionGate: flag(
		"Block a final answer while the task has unfinished steps. NYCODE_COMPLETION_GATE takes precedence.",
		true,
	),
});

const SubagentSettingsSchema = Type.Object({
	respawn: flag("Respawn a crashed foreground subagent. NYCODE_SUBAGENT_RESPAWN takes precedence.", true),
});

const exp = (key: keyof typeof SETTINGS_DEFAULTS.experimental, env: string, description: string) =>
	flag(`${description} Eval-gated, off by default. ${env} takes precedence.`, SETTINGS_DEFAULTS.experimental[key]);

const ExperimentalSettingsSchema = Type.Object({
	pruneToolResults: exp(
		"pruneToolResults",
		"NYCODE_EXP_PRUNE_TOOL_RESULTS",
		"Before compacting, replace old large tool results outside the recent tail with a short stub.",
	),
	freezeMemorySnapshot: exp(
		"freezeMemorySnapshot",
		"NYCODE_EXP_FREEZE_MEMORY",
		"Load identical AGENTS.md and CLAUDE.md once (the memory index is always frozen per session).",
	),
	imageOffloadOnOverflow: exp(
		"imageOffloadOnOverflow",
		"NYCODE_EXP_IMAGE_OFFLOAD",
		"When a request overflows the context window, drop the oldest images from earlier turns and retry once.",
	),
	loopGuard: exp(
		"loopGuard",
		"NYCODE_EXP_LOOP_GUARD",
		"Remind the model after 3, 5 and 8 consecutive identical tool calls.",
	),
	emptyResponseRetry: exp(
		"emptyResponseRetry",
		"NYCODE_EXP_EMPTY_RETRY",
		"Retry up to twice when the model ends a turn with no text and no tool call.",
	),
	sessionSearch: exp(
		"sessionSearch",
		"NYCODE_EXP_SESSION_SEARCH",
		"Register a deferred session_search tool backed by a lazy SQLite FTS5 index of past sessions.",
	),
	anchoredContextDelta: exp(
		"anchoredContextDelta",
		"NYCODE_EXP_CONTEXT_DELTA",
		"After compaction or context edits, project context usage from the last reported usage plus a signed estimate delta.",
	),
	subagentForkContext: exp(
		"subagentForkContext",
		"NYCODE_EXP_SUBAGENT_FORK",
		"Add forkContext to the subagent tool: the child starts from the parent's completed turns on the same model.",
	),
	mcpFlattenRoot: exp(
		"mcpFlattenRoot",
		"NYCODE_EXP_MCP_FLATTEN_ROOT",
		"MCP tool input schemas with anyOf/oneOf/allOf at the root are merged into one object schema (properties unioned, the alternatives named in the description), for providers that reject root combinators.",
	),
	layeredCompaction: exp(
		"layeredCompaction",
		"NYCODE_EXP_LAYERED_COMPACTION",
		"Compaction keeps a full-text archive of what it summarizes (<session>.archive.ndjson, 0600) searchable with a deferred compaction_archive tool, and its prompt dates the state (TASK AS OF THIS BLOCK), carries open objectives forward and keeps file:line references and errors verbatim.",
	),
	codemodeV2: exp(
		"codemodeV2",
		"NYCODE_EXP_CODEMODE_V2",
		"codemode payloads: a payloads field whose strings the script reads as payloads.<key> without escaping (a missing key fails before the script starts), and images returned by nested tools appended to the script result.",
	),
	webV2: exp(
		"webV2",
		"NYCODE_EXP_WEB_V2",
		"web_fetch v2: main-content extraction without navigation or data: URIs, local PDF text, a disk cache (0600, 15 min) read in slices with offset/limit/find, the prompt step on the cheapest same-provider model over page text fenced as untrusted, and refusal under NYCODE_OFFLINE.",
	),
	subagentV2: exp(
		"subagentV2",
		"NYCODE_EXP_SUBAGENT_V2",
		"Subagent tree limits: a timeout_ms field (handoff steer at 80%, stop at 100%), each child's tools capped by its parent's, a brief's '## Allowed edit surfaces' enforced in the child, the files the harness saw change listed in the result, and close background completions grouped into one message.",
	),
	subagentOutputSchema: exp(
		"subagentOutputSchema",
		"NYCODE_EXP_SUBAGENT_SCHEMA",
		"Add outputSchema to the subagent tool: the child returns JSON validated by a structured_output tool.",
	),
	searchV2: exp(
		"searchV2",
		"NYCODE_EXP_SEARCH_V2",
		"grep and find: refuse match-everything patterns, smart case, exclude globs, page cursor, grep rows grouped by file with a git mark, weak find results cut to samples.",
	),
	contentGuards: exp(
		"contentGuards",
		"NYCODE_EXP_CONTENT_GUARDS",
		"Scan read and web_fetch text for content aimed at the model (hidden characters, directives for summaries, script or credential links) and append an advisory; stop a write that would remove 60% or more of a curated document (docs, plans, agent files) of 40+ lines.",
	),
	memorySearch: exp(
		"memorySearch",
		"NYCODE_EXP_MEMORY_SEARCH",
		"Add a deferred memory_search tool (SQLite FTS5 index beside the memory notes, with hit counts) and note#section reads.",
	),
	contextIndex: exp(
		"contextIndex",
		"NYCODE_EXP_CONTEXT_INDEX",
		"Index tool output above 8 KiB (in-memory SQLite FTS5) and show its head, matching chunks and tail with a handle for a context_search tool; after a compaction, restore a 2 KiB block of recent requests, edited files and open errors.",
	),
	lspV2: exp(
		"lspV2",
		"NYCODE_EXP_LSP_V2",
		"LSP: name cold, missing or failed diagnostics instead of reporting clean, cap the post-edit wait at 4 s (late results follow), report open dependents, and add lsp_rename, lsp_code_action, lsp_implementation, lsp_type_definition and lsp_call_hierarchy.",
	),
});

const timeoutMs = (description: string) => Type.Optional(Type.Integer({ minimum: 1, description }));

const ToolsSettingsSchema = Type.Object({
	timeouts: Type.Optional(
		Type.Object({
			bash: timeoutMs(
				"Default bash timeout in ms when a call sets none (1000..1800000). BASH_DEFAULT_TIMEOUT_MS takes precedence.",
			),
			web_fetch: timeoutMs("Per-hop timeout of web_fetch and web_search in ms (1000..120000)."),
			mcp_call: timeoutMs("MCP request timeout in ms for servers without their own `timeout` (1000..3600000)."),
			extension_tool_call: timeoutMs("Time limit of an extension tool_call guard in ms (50..600000)."),
		}),
	),
	bash: Type.Optional(
		Type.Object({
			backgroundOnTimeout: flag(
				"Keep a command that hits its timeout running in the background. NYCODE_BASH_TIMEOUT_BG takes precedence.",
				false,
			),
		}),
	),
});

const TodoSettingsSchema = Type.Object({
	staleReminder: flag("Remind the model of a stale todo list. NYCODE_TODO_SYNC takes precedence.", true),
	sync: flag(
		"Todo sync: end-of-turn check, items for background work, 30-call reminder. NYCODE_TODO_SYNC_V2 takes precedence.",
		false,
	),
});

/** A phase's model (`provider/id`) and thinking level. */
function PhaseProfileSchema(when: string) {
	return Type.Object({
		model: Type.Optional(Type.String({ description: `Model to use ${when}, as provider/id.` })),
		thinking: Type.Optional(
			Type.Union(
				["off", "minimal", "low", "medium", "high", "xhigh", "max"].map((level) => Type.Literal(level)),
				{ description: `Thinking level to use ${when}.` },
			),
		),
	});
}

const PlanSettingsSchema = Type.Object({
	gate: flag("Keep plan mode open until the plan is submitted. NYCODE_PLAN_GATE takes precedence.", true),
	readOnlyTools: Type.Optional(
		Type.Array(Type.String(), {
			description:
				'Tools plan mode allows besides the read-only built-ins and the MCP tools that declare readOnlyHint. Names or simple globs, for example "mcp__docs__*".',
			default: SETTINGS_DEFAULTS.plan.readOnlyTools,
		}),
	),
	profiles: Type.Optional(
		Type.Object(
			{
				planning: Type.Optional(PhaseProfileSchema("while planning")),
				executing: Type.Optional(PhaseProfileSchema("while executing an approved plan")),
			},
			{
				description:
					"Optional model and thinking level per plan phase; the pre-plan choice is restored at the end unless you changed it by hand. Unset: no change.",
			},
		),
	),
});

const BashSettingsSchema = Type.Object({
	mainGuard: Type.Optional(
		Type.Object({
			enabled: flag(
				"In the main interactive session, cap the bash timeout and refuse sleeps of 30 s or more and polling loops, so control returns to you. Subagents and print mode are not affected.",
				SETTINGS_DEFAULTS.bash.mainGuard.enabled,
			),
			timeoutSec: Type.Optional(
				Type.Integer({
					minimum: 1,
					description: "Timeout in seconds of a bash call that sets none, in the main session.",
					default: SETTINGS_DEFAULTS.bash.mainGuard.timeoutSec,
				}),
			),
			capSec: Type.Optional(
				Type.Integer({
					minimum: 1,
					description: "Longest timeout in seconds a bash call may ask for, in the main session.",
					default: SETTINGS_DEFAULTS.bash.mainGuard.capSec,
				}),
			),
		}),
	),
});

const FooterSettingsSchema = Type.Object({
	stats: flag("Show the stats line (tokens, cost and model) in the footer.", SETTINGS_DEFAULTS.footer.stats),
});

const NotifySettingsSchema = Type.Object({
	sound: flag("Play a sound when the agent finishes. NYCODE_SOUND_NOTIFY takes precedence.", true),
	desktop: flag("Send a desktop notification when the agent finishes.", SETTINGS_DEFAULTS.notify.desktop),
});

const text = (description: string) => Type.Optional(Type.String({ description }));

const McpSettingsSchema = Type.Object({
	configPath: text(
		"MCP servers file; defaults to mcp.json in the agent directory. NYCODE_MCP_CONFIG takes precedence.",
	),
});

const HookCommandSchema = Type.Union([
	Type.Object({
		type: Type.Literal("command"),
		command: Type.String(),
		timeout: Type.Optional(Type.Number({ minimum: 0 })),
	}),
	Type.Object({
		type: Type.Literal("internal"),
		name: Type.String({ description: "A hook of the core, run in-process." }),
		timeout: Type.Optional(Type.Number({ minimum: 0 })),
	}),
]);

const HookMatcherSchema = Type.Object({
	matcher: Type.Optional(Type.String()),
	hooks: Type.Array(HookCommandSchema),
});

const StatusLineSettingsSchema = Type.Object({
	type: Type.Literal("command"),
	command: Type.String(),
	padding: Type.Optional(Type.Number({ minimum: 0 })),
});

/** Properties added to `SettingsSchema`, one per block of section 5. */
export const NycodeSettingsProperties = {
	permissions: Type.Optional(PermissionsSettingsSchema),
	sandbox: Type.Optional(SandboxSettingsSchema),
	harness: Type.Optional(HarnessSettingsSchema),
	subagent: Type.Optional(SubagentSettingsSchema),
	experimental: Type.Optional(ExperimentalSettingsSchema),
	tools: Type.Optional(ToolsSettingsSchema),
	todo: Type.Optional(TodoSettingsSchema),
	plan: Type.Optional(PlanSettingsSchema),
	bash: Type.Optional(BashSettingsSchema),
	footer: Type.Optional(FooterSettingsSchema),
	editorMode: Type.Optional(
		Type.Union([Type.Literal("normal"), Type.Literal("vim")], {
			description: 'Prompt editor keys: "normal" or "vim".',
			default: SETTINGS_DEFAULTS.editorMode,
		}),
	),
	notify: Type.Optional(NotifySettingsSchema),
	mcp: Type.Optional(McpSettingsSchema),
	hooks: Type.Optional(
		Type.Record(Type.String(), Type.Array(HookMatcherSchema), {
			description: "Command hooks by event name, read by the hooks extension.",
		}),
	),
	statusLine: Type.Optional(StatusLineSettingsSchema),
	env: Type.Optional(
		Type.Record(Type.String(), Type.String(), {
			description: "Environment variables exported to hooks and the status line command.",
		}),
	),
};

export type HooksSettings = NonNullable<Static<typeof NycodeSettingsProperties.hooks>>;
export type StatusLineSettings = NonNullable<Static<typeof NycodeSettingsProperties.statusLine>>;
