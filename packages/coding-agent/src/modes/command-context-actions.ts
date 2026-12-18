// Session actions that extension command handlers get in the headless modes (print, JSON, RPC).
import type { AgentSession } from "../core/agent-session/agent-session.ts";
import type { AgentSessionRuntime } from "../core/agent-session/agent-session-runtime.ts";
import { NO_CWD_SWITCH } from "../core/cwd-switch/no-cwd-switch.ts";
import { hasSessionCwd } from "../core/cwd-switch/transition.ts";
import type { ExtensionCommandContextActions } from "../core/extensions/index.ts";

/**
 * The command-context actions of a headless mode. `getSession` is read at each call: a session switch replaces
 * the session the actions act on.
 */
export function headlessCommandContextActions(
	runtimeHost: AgentSessionRuntime,
	getSession: () => AgentSession,
): ExtensionCommandContextActions {
	return {
		waitForIdle: () => getSession().waitForIdle(),
		newSession: async (options) => runtimeHost.newSession(options),
		fork: async (entryId, options) => {
			const result = await runtimeHost.fork(entryId, options);
			return { cancelled: result.cancelled };
		},
		navigateTree: async (targetId, options) => {
			const result = await getSession().navigateTree(targetId, options);
			return { cancelled: result.cancelled };
		},
		switchSession: async (sessionPath, options) =>
			hasSessionCwd(options) ? NO_CWD_SWITCH : runtimeHost.switchSession(sessionPath, options),
		reload: async () => {
			await getSession().reload();
		},
	};
}
