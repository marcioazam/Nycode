/**
 * Claude's subagent `isolation: worktree`: delegates to the shared worktree manager
 * (`core/worktree/manager.ts`) to create a temporary isolated git worktree branched
 * from the parent's working tree (a clean tree starts from `resolveDefaultBaseRef`, not necessarily HEAD) and clean it up automatically when unchanged.
 * Every git call is hardened there (`core/worktree/git.ts`): no inherited repository
 * selectors, hooks, fsmonitor or prompts, a timeout per call, and repo-local filter
 * drivers neutralized while files are checked out, compared and removed.
 */

import { createWorktree, removeWorktree } from "../../../core/worktree/manager.ts";

export interface AgentWorktree {
	dir: string;
	branch: string;
	/** The commit the worktree started from; unchanged HEAD plus a clean tree means
	 * the agent made no changes and the worktree can go. */
	baseSha: string;
	/** True when created by a WorktreeCreate hook rather than git worktree. */
	managedByHook?: boolean;
}

/** Create the temporary worktree, or explain why it cannot exist (not a git
 * repository, git failure): the caller must fail the run rather than silently
 * dropping the isolation boundary the agent declared. */
export async function createAgentWorktree(
	repoCwd: string,
	agentName: string,
): Promise<AgentWorktree | { error: string }> {
	const result = await createWorktree({
		repoCwd,
		name: agentName,
		useTempDir: true,
		branchPrefix: "agent/",
		projectTrusted: false,
		fromParentWorkingTree: true,
	});
	if (result.kind === "error") return { error: result.error };
	return {
		dir: result.worktree.dir,
		branch: result.worktree.branch,
		baseSha: result.worktree.baseSha,
		...(result.worktree.managedByHook ? { managedByHook: true } : {}),
	};
}

/** Remove the worktree and its branch when the agent made no changes (clean tree,
 * HEAD still at the base); keep both otherwise so the changes survive for the parent
 * to inspect. A cleanup that fails keeps the worktree: losing work is never acceptable. */
export async function cleanupAgentWorktree(repoCwd: string, worktree: AgentWorktree): Promise<"removed" | "kept"> {
	const result = await removeWorktree({
		repoCwd,
		worktree,
		force: false,
		deleteBranch: true,
	});
	return result.kind === "removed" ? "removed" : "kept";
}
