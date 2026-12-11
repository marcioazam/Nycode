// Env a subagent child receives from its agent definition and the experimental flags: per-agent permissions,
// the max-turns summary step and the parent's cache affinity key; also the respawn setting the spawn site reads.
import type { ExtensionAPI } from "../../../core/extensions/types.ts";
import { AGENT_PERMISSIONS_ENV, chainAgentPermissions } from "../../../core/permissions/rules/agent-layer.ts";
import {
	type ExperimentalFeature,
	experimentalEnabled,
	resolveNycodeSettings,
} from "../../../core/settings/settings-nycode.ts";
import type { Settings } from "../../../core/settings/settings-schema.ts";
import { MAX_TURNS_ENV, MAX_TURNS_SUMMARY_ENV } from "../../../core/subagent/max-turns-summary.ts";
import type { AgentConfig } from "../registry/agents.ts";

/** Routing key the child sends to its provider instead of its own session id (experimental.subagentCacheAffinity). */
export const CACHE_AFFINITY_ENV = "NYCODE_CACHE_AFFINITY_KEY";

interface ChildEnvSource {
	flag(feature: ExperimentalFeature): boolean;
	settings(): Settings;
	sessionId(): string;
}

// The spawn sites sit far from the extension API, so the current session registers its settings and id here
// at session_start. Unset (hook runners, tests) means every flag is off.
let source: ChildEnvSource | undefined;

/** Registers where the flags and the session id come from; called at every session_start. */
export function configureChildEnv(nycode: ExtensionAPI, sessionManager: { getSessionId(): string }): void {
	source = {
		flag: (feature) => {
			// shortcut: settings are unreadable while the extension loads or after a /reload (stale api): off.
			try {
				return experimentalEnabled(nycode.getSettings(), process.env, feature);
			} catch {
				return false;
			}
		},
		settings: () => nycode.getSettings(),
		sessionId: () => sessionManager.getSessionId(),
	};
}

/** Whether a failed foreground child is restarted (core/run.ts): `subagent.respawn`, NYCODE_SUBAGENT_RESPAWN first. */
export function respawnEnabled(): boolean {
	let settings: Settings = {};
	try {
		settings = source?.settings() ?? {};
	} catch {
		// Unreadable settings (see flag) and no registered session leave the env and the default (on).
	}
	try {
		return resolveNycodeSettings(settings, process.env).subagent.respawn;
	} catch {
		// run.ts calls this outside shouldRespawn's try: as respawn/index.ts promises, an exception while deciding
		// means no respawn.
		return false;
	}
}

/** Whether this agent's child gets the summary turn: the global flag or the agent's own frontmatter. */
function summarizesOnMaxTurns(agent: AgentConfig): boolean {
	return (
		agent.maxTurns !== undefined && (agent.summarizeOnMaxTurns === true || !!source?.flag("subagentMaxTurnsSummary"))
	);
}

/** Assistant turns after which the parent ends the child: maxTurns, plus the summary turn when it is on. */
export function turnKillLimit(agent: AgentConfig): number | undefined {
	if (agent.maxTurns === undefined) return undefined;
	return summarizesOnMaxTurns(agent) ? agent.maxTurns + 1 : agent.maxTurns;
}

/** Child env for one agent run; empty when the agent and the flags ask for nothing. */
export function childRunEnv(agent: AgentConfig): Record<string, string> {
	const env: Record<string, string> = {};
	if (agent.permissions)
		env[AGENT_PERMISSIONS_ENV] = chainAgentPermissions(process.env[AGENT_PERMISSIONS_ENV], agent.permissions);
	if (agent.maxTurns !== undefined && summarizesOnMaxTurns(agent)) {
		env[MAX_TURNS_ENV] = String(agent.maxTurns);
		env[MAX_TURNS_SUMMARY_ENV] = "1";
	} else if (process.env[MAX_TURNS_SUMMARY_ENV] !== undefined) {
		// This process is itself a summarizing child: its own cap must not leak into a grandchild.
		env[MAX_TURNS_ENV] = "";
		env[MAX_TURNS_SUMMARY_ENV] = "";
	}
	if (source?.flag("subagentCacheAffinity")) {
		// A child of a child keeps the root's key, so the whole tree shares one routing key.
		env[CACHE_AFFINITY_ENV] = process.env[CACHE_AFFINITY_ENV] || source.sessionId();
	}
	return env;
}
