/**
 * Claude's subagent `isolation: worktree`: a temporary git worktree giving the
 * child an isolated copy of the repository, branched from the repository's default
 * branch (origin/HEAD, falling back to main/master, then the current HEAD) rather
 * than the parent session's HEAD, and automatically cleaned up when the subagent
 * makes no changes. Divergence, documented in the subagent README: nycode sets the
 * child's working directory into the worktree but does not police commands that
 * navigate back out, which Claude additionally enforces per call.
 *
 * Every git call is hardened: repository selectors inherited from the parent
 * environment (GIT_DIR, GIT_WORK_TREE, GIT_CONFIG_*, ...) are removed, hooks and
 * fsmonitor are disabled, prompts are off, each call has a timeout, and the checkout
 * runs with the repository-local clean/smudge/process filter drivers neutralized so a
 * tampered `.git/config` cannot run commands during worktree creation. Filter drivers
 * from the user's global or system config (for example git-lfs) stay active.
 */

import { randomUUID } from "node:crypto";
import * as os from "node:os";
import * as path from "node:path";
import { execCommand } from "../../../core/exec.ts";
import { readOnlyGitEnv } from "../../../utils/git.ts";
import { buildSafeGitArgs, cleanGitEnv } from "../../../utils/safe-git.ts";
import { errorMessage } from "../../_shared/util/values.ts";

/** Environment variables that redirect git to another repository, index or config. */
export const GIT_SELECTOR_ENV_KEYS = [
	"GIT_DIR",
	"GIT_WORK_TREE",
	"GIT_COMMON_DIR",
	"GIT_INDEX_FILE",
	"GIT_OBJECT_DIRECTORY",
	"GIT_ALTERNATE_OBJECT_DIRECTORIES",
	"GIT_CONFIG",
	"GIT_CONFIG_PARAMETERS",
	"GIT_CONFIG_COUNT",
	"GIT_CEILING_DIRECTORIES",
	"GIT_PREFIX",
	"GIT_SHALLOW_FILE",
	"GIT_GRAFT_FILE",
	"GIT_REPLACE_REF_BASE",
	"GIT_ATTR_SOURCE",
] as const;

const GIT_TIMEOUT_MS = 30_000;
const SAFE_CONFIG = ["-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false"];

/** A copy of `env` without git repository selectors, with prompts and lazy fetches off. */
export function gitEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const out: NodeJS.ProcessEnv = { ...env };
	for (const key of Object.keys(out)) {
		if ((GIT_SELECTOR_ENV_KEYS as readonly string[]).includes(key) || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) {
			delete out[key];
		}
	}
	out.GIT_TERMINAL_PROMPT = "0";
	out.GIT_NO_LAZY_FETCH = "1";
	return out;
}

interface GitOptions {
	extraConfig?: string[];
	maxBuffer?: number;
	allowTruncated?: boolean;
	/** The command only reads (status): it must not take `.git/index.lock` (GIT_OPTIONAL_LOCKS=0). */
	readOnly?: boolean;
}

async function runGit(
	cwd: string,
	args: string[],
	options: GitOptions = {},
): Promise<{ stdout: string; truncated: boolean }> {
	const result = await execCommand(
		"git",
		buildSafeGitArgs([...SAFE_CONFIG, ...(options.extraConfig ?? []), ...args]),
		cwd,
		{
			env: options.readOnly ? readOnlyGitEnv(gitEnv(cleanGitEnv())) : gitEnv(cleanGitEnv()),
			timeout: GIT_TIMEOUT_MS,
			maxBuffer: options.maxBuffer ?? 16 * 1024 * 1024,
		},
	);
	if (result.truncated && options.allowTruncated) return { stdout: result.stdout, truncated: true };
	if (result.code !== 0 || result.killed) {
		const detail = result.stderr.trim() || (result.killed ? "timed out" : `exit ${result.code}`);
		throw new Error(`git ${args[0] ?? ""} failed: ${detail}`);
	}
	return { stdout: result.stdout, truncated: false };
}

const git = async (cwd: string, ...args: string[]): Promise<string> => (await runGit(cwd, args)).stdout.trim();

export interface AgentWorktree {
	dir: string;
	branch: string;
	/** The commit the worktree started from; unchanged HEAD plus a clean tree means
	 * the agent made no changes and the worktree can go. */
	baseSha: string;
}

async function defaultBranch(repoCwd: string): Promise<string> {
	try {
		return await git(repoCwd, "symbolic-ref", "--short", "refs/remotes/origin/HEAD");
	} catch {
		// No origin/HEAD (local-only repo, or never fetched): try the conventional names.
	}
	for (const name of ["main", "master"]) {
		try {
			await git(repoCwd, "show-ref", "--verify", `refs/heads/${name}`);
			return name;
		} catch {
			// Not this one.
		}
	}
	return "HEAD";
}

/** `-c` overrides that disable every filter driver defined in the repository-local config. */
async function localFilterOverrides(repoCwd: string): Promise<string[]> {
	let listing = "";
	try {
		// --includes: with --local git skips include.path files by default, and drivers defined there would still run.
		listing = await git(
			repoCwd,
			"config",
			"--local",
			"--includes",
			"--null",
			"--name-only",
			"--get-regexp",
			"^filter\\.",
		);
	} catch {
		// No local filter entries (git exits 1): nothing to neutralize.
		return [];
	}
	const names = new Set<string>();
	for (const key of listing.split("\0")) {
		const m = /^filter\.(.+)\.(clean|smudge|process|required)$/i.exec(key.trim());
		if (m) names.add(m[1]!);
	}
	const out: string[] = [];
	for (const name of names) {
		out.push("-c", `filter.${name}.clean=`, "-c", `filter.${name}.smudge=`);
		out.push("-c", `filter.${name}.process=`, "-c", `filter.${name}.required=false`);
	}
	return out;
}

/** Create the temporary worktree, or explain why it cannot exist (not a git
 * repository, git failure): the caller must fail the run rather than silently
 * dropping the isolation boundary the agent declared. */
export async function createAgentWorktree(
	repoCwd: string,
	agentName: string,
): Promise<AgentWorktree | { error: string }> {
	try {
		await git(repoCwd, "rev-parse", "--is-inside-work-tree");
	} catch {
		return { error: `${repoCwd} is not a git repository` };
	}
	const suffix = randomUUID().slice(0, 8);
	const safeName = agentName.replace(/[^A-Za-z0-9_-]+/g, "-");
	const dir = path.join(os.tmpdir(), `nycode-agent-worktree-${safeName}-${suffix}`);
	const branch = `agent/${safeName}-${suffix}`;
	try {
		const base = await defaultBranch(repoCwd);
		// Create without checkout, then populate with filters neutralized so no repo-local
		// driver runs while files are written.
		await git(repoCwd, "worktree", "add", "--no-checkout", "-b", branch, dir, base);
		const overrides = await localFilterOverrides(repoCwd);
		await runGit(dir, ["reset", "--hard", "--no-recurse-submodules", "HEAD"], { extraConfig: overrides });
		return { dir, branch, baseSha: await git(dir, "rev-parse", "HEAD") };
	} catch (error) {
		return { error: errorMessage(error) };
	}
}

/** Remove the worktree and its branch when the agent made no changes (clean tree,
 * HEAD still at the base), as Claude documents; keep both otherwise so the changes
 * survive for the parent to inspect. A cleanup that fails keeps the worktree:
 * losing work is the only unacceptable outcome here. */
export async function cleanupAgentWorktree(repoCwd: string, worktree: AgentWorktree): Promise<"removed" | "kept"> {
	try {
		// Only emptiness matters: a tiny buffer is enough, and output past it means "dirty". Status (and the
		// status that `worktree remove` runs itself) applies the clean filter, so repo-local drivers stay off.
		const overrides = await localFilterOverrides(repoCwd);
		const status = await runGit(worktree.dir, ["status", "--porcelain", "-z"], {
			readOnly: true,
			extraConfig: overrides,
			maxBuffer: 4096,
			allowTruncated: true,
		});
		if (status.truncated || status.stdout.length > 0) return "kept";
		const head = await git(worktree.dir, "rev-parse", "HEAD");
		if (head !== worktree.baseSha) return "kept";
		await runGit(repoCwd, ["worktree", "remove", "--", worktree.dir], { extraConfig: overrides });
		await git(repoCwd, "branch", "-D", "--", worktree.branch);
		return "removed";
	} catch {
		return "kept";
	}
}
