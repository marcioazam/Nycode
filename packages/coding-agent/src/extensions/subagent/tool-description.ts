// The description of the `subagent` tool: the modes, where agents come from, and the parts that depend on the
// fleet's send switch, the routing policy and the eval-gated delegation fields.
import { CONFIG_DIR_NAME } from "../../config.ts";
import type { DelegationFlags } from "./core/params.ts";
import { sendEnabled } from "./fleet/source.ts";
import type { RoutingPolicy } from "./routing/policy.ts";
import { routingDescription } from "./routing/text.ts";

/** The text the model reads for the tool, rebuilt whenever the policy or the delegation flags change. */
export function subagentToolDescription(routingPolicy: RoutingPolicy | undefined, delegation: DelegationFlags): string {
	return [
		"Delegate tasks to specialized subagents with isolated context.",
		"Modes: single (agent + task), parallel (tasks array), chain (sequential with {previous} placeholder).",
		"In the interactive root session every delegation (single, parallel, chain) runs in the background by default so the user keeps the main prompt: it returns at once and the result arrives as a message when it finishes (do not poll); pass background: false to wait for the result. Elsewhere (nested, non-interactive) calls run in the foreground and background: true is single mode only. {status: true} lists runs.",
		`Agents come from ~/${CONFIG_DIR_NAME}/agent/agents, plus project .claude/agents and ${CONFIG_DIR_NAME}/agents once the project is trusted.`,
		'agentScope: "user" or "project" narrows to one source.',
		...(sendEnabled()
			? [
					"{send: <run id>, task: <message>} redirects a live background run (background runs only); the message is delivered at its next turn boundary, not mid tool call, labelled as yours and never as the user's.",
				]
			: []),
		...(routingPolicy ? [routingDescription(routingPolicy)] : []),
		...(delegation.v2
			? [
					"A task with a '## Allowed edit surfaces' section (one glob per '- ' line) confines the child's edit/write calls to those paths; results end with the files the harness saw change.",
				]
			: []),
	].join(" ");
}
