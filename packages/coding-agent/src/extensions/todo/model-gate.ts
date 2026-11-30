/**
 * Adaptive gating for the `todo` tool on frontier Gen 5+ models (Achado 35).
 *
 * Gen 5+ models (Claude Opus 4.8+, Sonnet/Opus/Haiku/Fable/Mythos 5+, GPT-5+, Gemini 3+)
 * rarely call `todo` in standard turns; omitting the tool in `"auto"` mode saves ~250 schema
 * tokens (~365 tokens with snippet + guidelines) while keeping `/todos`, `/todos-widget`,
 * and `plan-link` synchronization intact.
 *
 * Defaults to exposing `todo` when `modelId` is undefined or pre-4.8/pre-5 so existing
 * sessions and tests keep full todo visibility.
 */

export type TodoToolMode = "auto" | "always" | "on" | "off";

const FRONTIER_GEN5_PATTERNS: readonly RegExp[] = [
	/\bclaude-opus-4[.-][89]\b/i,
	/\bclaude-(?:opus|sonnet|haiku|fable|mythos)-[5-9](?:[.-]|$)/i,
	/\bclaude-(?:opus|sonnet|haiku)-latest\b/i,
	/\bgpt-[5-9](?:[.-]|$)/i,
	/\bgemini-[3-9](?:[.-]|$)/i,
];

/** Whether a model ID belongs to a frontier Gen 5+ family that tracks multi-step work autonomously. */
export function isAutonomousTaskTrackingModel(modelId: string | undefined): boolean {
	if (!modelId) return false;
	const normalized = modelId.trim();
	if (!normalized) return false;
	return FRONTIER_GEN5_PATTERNS.some((pattern) => pattern.test(normalized));
}

/** Tolerantly read `todo.mode` from raw settings or env (`NYCODE_TODO_MODE`), defaulting to `"auto"`. */
export function readTodoMode(settings: unknown, env: Record<string, string | undefined> = process.env): TodoToolMode {
	const envRaw = env.NYCODE_TODO_MODE?.trim().toLowerCase();
	if (envRaw === "auto" || envRaw === "always" || envRaw === "on" || envRaw === "off") return envRaw;
	if (typeof settings === "object" && settings !== null) {
		const todoSection = (settings as { todo?: unknown }).todo;
		if (typeof todoSection === "object" && todoSection !== null) {
			const raw = (todoSection as { mode?: unknown }).mode;
			if (raw === "auto" || raw === "always" || raw === "on" || raw === "off") return raw;
		}
	}
	return "auto";
}

export interface ShouldExposeTodoOptions {
	mode: TodoToolMode;
	modelId?: string;
	planExecuting: boolean;
	explicitToolsFlag?: boolean;
	env?: Record<string, string | undefined>;
}

/** Decide whether the `todo` tool should be exposed in the active toolset. */
export function shouldExposeTodoTool(opts: ShouldExposeTodoOptions): boolean {
	const env = opts.env ?? process.env;
	if (env.NYCODE_ENABLE_TODO === "1" || env.CLAUDE_CODE_ENABLE_TODO_TOOLS === "1" || opts.explicitToolsFlag === true) {
		return true;
	}
	if (opts.mode === "always" || opts.mode === "on") return true;
	if (opts.mode === "off") return false;
	if (opts.planExecuting) return true;
	return !isAutonomousTaskTrackingModel(opts.modelId);
}
