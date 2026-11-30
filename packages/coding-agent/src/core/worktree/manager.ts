import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import { errorMessage } from "../../extensions/_shared/util/values.ts";
import { worktreeHooksSlot } from "../../extensions/hooks/bridge/fs-worktree-events.ts";
import { copyWorktreeIncludes } from "./include.ts";

const execFileAsync = promisify(execFile);

export interface WorktreeSettings {
	baseRef?: string;
	sparsePaths?: string[];
	symlinkDirectories?: string[];
	bgIsolation?: "worktree" | "shared";
}

export interface ManagedWorktree {
	dir: string;
	branch: string;
	repoRoot: string;
	baseSha: string;
	managedByHook?: boolean;
	copiedIncludes?: string[];
	symlinkedDirectories?: string[];
}

export type CreateWorktreeResult = { kind: "created"; worktree: ManagedWorktree } | { kind: "error"; error: string };

export type RemoveWorktreeResult =
	| { kind: "removed" }
	| { kind: "dirty"; status: string; hasNewCommits: boolean }
	| { kind: "error"; error: string };

export interface WorktreeListEntry {
	dir: string;
	head: string;
	branch?: string;
	bare?: boolean;
	detached?: boolean;
}

export interface CreateWorktreeOptions {
	repoCwd: string;
	name?: string;
	dir?: string;
	baseRef?: string;
	sparsePaths?: string[];
	symlinkDirectories?: string[];
	projectTrusted?: boolean;
	useTempDir?: boolean;
	branchPrefix?: string;
}

export type PrProvider = "github" | "gitlab" | "bitbucket";

export interface PrRef {
	provider: PrProvider;
	number?: number;
	url: string;
	owner?: string;
	repo?: string;
	branch?: string;
}

export interface PrSessionCandidate {
	id: string;
	path: string;
	name?: string;
	cwd?: string;
	prRef?: PrRef;
}

export interface ResolveFromPrOptions {
	cwd: string;
	value?: string;
	sessions: readonly PrSessionCandidate[];
	ghRunner?: (args: string[], cwd: string) => Promise<string>;
}

export type ResolveFromPrResult =
	| { kind: "matched"; session: PrSessionCandidate; prRef: PrRef }
	| { kind: "not_found"; prRef?: PrRef; reason: string };

async function git(cwd: string, ...args: string[]): Promise<string> {
	const { stdout } = await execFileAsync("git", args, { cwd });
	return stdout.trim();
}

async function resolveDefaultBaseRef(repoCwd: string, configured?: string): Promise<string> {
	if (configured?.trim()) return configured.trim();
	try {
		return await git(repoCwd, "symbolic-ref", "--short", "refs/remotes/origin/HEAD");
	} catch {
		// Local-only repo without origin/HEAD
	}
	for (const name of ["main", "master"]) {
		try {
			await git(repoCwd, "show-ref", "--verify", `refs/heads/${name}`);
			return name;
		} catch {
			// Try next candidate
		}
	}
	return "HEAD";
}

function sanitizeWorktreeName(name: string | undefined): string {
	const cleaned = (name ?? "")
		.trim()
		.replace(/[^A-Za-z0-9._-]+/g, "-")
		.replace(/^-+|-+$/g, "");
	if (!cleaned || /^\.+$/.test(cleaned)) return `wt-${randomUUID().slice(0, 8)}`;
	return cleaned;
}

function applySymlinkDirectories(repoRoot: string, worktreeDir: string, dirs: readonly string[] | undefined): string[] {
	if (!dirs || dirs.length === 0) return [];
	const repoReal = fs.realpathSync(repoRoot);
	const wtReal = fs.realpathSync(worktreeDir);
	const created: string[] = [];
	for (const raw of dirs) {
		const trimmed = raw.trim().replace(/[\\/]+$/, "");
		if (!trimmed || path.isAbsolute(trimmed) || trimmed.split(/[\\/]/).includes("..")) continue;
		if (trimmed === ".git" || trimmed.startsWith(".git/") || trimmed.startsWith(".git\\")) continue;
		const src = path.resolve(repoReal, trimmed);
		if (!fs.existsSync(src)) continue;
		const srcReal = fs.realpathSync(src);
		if (!srcReal.startsWith(repoReal + path.sep)) continue;
		if (!fs.statSync(srcReal).isDirectory()) continue;
		const dest = path.resolve(wtReal, trimmed);
		if (!dest.startsWith(wtReal + path.sep)) continue;
		if (fs.existsSync(dest)) continue;
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		fs.symlinkSync(srcReal, dest, "dir");
		created.push(trimmed.split(path.sep).join("/"));
	}
	return created;
}

/** Creates an isolated git worktree (or delegates to a `WorktreeCreate` hook when configured). */
export async function createWorktree(opts: CreateWorktreeOptions): Promise<CreateWorktreeResult> {
	const safeName = sanitizeWorktreeName(opts.name);
	const hookHandlers = worktreeHooksSlot.get();
	if (hookHandlers) {
		const hookResult = await hookHandlers.create({ repoCwd: opts.repoCwd, agentName: safeName });
		if (hookResult) {
			if (hookResult.kind === "error") return { kind: "error", error: hookResult.error };
			let baseSha = "";
			let root = opts.repoCwd;
			try {
				baseSha = await git(hookResult.worktreePath, "rev-parse", "HEAD");
				root = await git(opts.repoCwd, "rev-parse", "--show-toplevel");
			} catch {
				// Non-git VCS managed by custom hook
			}
			return {
				kind: "created",
				worktree: { dir: hookResult.worktreePath, branch: "", repoRoot: root, baseSha, managedByHook: true },
			};
		}
	}

	let repoRoot: string;
	try {
		repoRoot = await git(opts.repoCwd, "rev-parse", "--show-toplevel");
	} catch {
		return { kind: "error", error: `${opts.repoCwd} is not a git repository` };
	}

	const suffix = randomUUID().slice(0, 8);
	const dir = opts.dir
		? path.resolve(opts.repoCwd, opts.dir)
		: opts.useTempDir
			? path.join(os.tmpdir(), `nycode-agent-worktree-${safeName}-${suffix}`)
			: path.join(repoRoot, ".nycode", "worktrees", `${safeName}-${suffix}`);
	const branchPrefix = opts.branchPrefix ?? "worktree/";
	const branch = `${branchPrefix}${safeName}-${suffix}`;
	const baseRef = await resolveDefaultBaseRef(repoRoot, opts.baseRef);

	try {
		fs.mkdirSync(path.dirname(dir), { recursive: true });
		if (opts.sparsePaths && opts.sparsePaths.length > 0) {
			await git(repoRoot, "worktree", "add", "--no-checkout", "-b", branch, dir, baseRef);
			await git(dir, "sparse-checkout", "init", "--cone");
			await git(dir, "sparse-checkout", "set", ...opts.sparsePaths);
			await git(dir, "checkout", branch);
		} else {
			await git(repoRoot, "worktree", "add", "-b", branch, dir, baseRef);
		}
		const baseSha = await git(dir, "rev-parse", "HEAD");
		const symlinkedDirectories = applySymlinkDirectories(repoRoot, dir, opts.symlinkDirectories);
		const includeRes = copyWorktreeIncludes({
			repoRoot,
			worktreeDir: dir,
			projectTrusted: opts.projectTrusted === true,
		});
		return {
			kind: "created",
			worktree: {
				dir,
				branch,
				repoRoot,
				baseSha,
				...(includeRes.copied.length > 0 ? { copiedIncludes: includeRes.copied } : {}),
				...(symlinkedDirectories.length > 0 ? { symlinkedDirectories } : {}),
			},
		};
	} catch (error) {
		return { kind: "error", error: errorMessage(error) };
	}
}

/** Checks whether a worktree has uncommitted changes or new commits past `baseSha`. */
export async function isWorktreeDirty(
	worktreeDir: string,
	baseSha?: string,
	ignoredUntracked?: readonly string[],
): Promise<{ dirty: boolean; status: string; hasNewCommits: boolean }> {
	const rawStatus = await git(worktreeDir, "status", "--porcelain");
	const ignoreSet = new Set(ignoredUntracked ?? []);
	const filteredLines = rawStatus.split(/\r?\n/).filter((line) => {
		if (!line) return false;
		if (line.startsWith("?? ")) {
			const rel = line
				.slice(3)
				.trim()
				.replace(/^"(.*)"$/, "$1");
			if (ignoreSet.has(rel)) {
				const st = fs.lstatSync(path.join(worktreeDir, rel), { throwIfNoEntry: false });
				if (st?.isSymbolicLink()) return false;
			}
		}
		return true;
	});
	const status = filteredLines.join("\n");
	let hasNewCommits = false;
	if (baseSha) {
		const head = await git(worktreeDir, "rev-parse", "HEAD");
		hasNewCommits = head !== baseSha;
	}
	return { dirty: status.length > 0 || hasNewCommits, status, hasNewCommits };
}

/** Removes a worktree and (by default) its branch. Refuses dirty trees unless `force: true`. */
export async function removeWorktree(opts: {
	repoCwd: string;
	worktree: Pick<ManagedWorktree, "dir" | "branch" | "baseSha" | "managedByHook" | "symlinkedDirectories">;
	force?: boolean;
	deleteBranch?: boolean;
}): Promise<RemoveWorktreeResult> {
	const hookHandlers = worktreeHooksSlot.get();
	if (hookHandlers && opts.worktree.managedByHook) {
		const hookResult = await hookHandlers.remove({
			repoCwd: opts.repoCwd,
			worktreePath: opts.worktree.dir,
			branch: opts.worktree.branch || undefined,
		});
		if (hookResult) {
			return hookResult.kind === "removed" ? { kind: "removed" } : { kind: "error", error: hookResult.error };
		}
	}

	try {
		if (!opts.force && fs.existsSync(opts.worktree.dir)) {
			const check = await isWorktreeDirty(
				opts.worktree.dir,
				opts.worktree.baseSha,
				opts.worktree.symlinkedDirectories,
			);
			if (check.dirty) {
				return { kind: "dirty", status: check.status, hasNewCommits: check.hasNewCommits };
			}
		}
		// Remove managed symlink directories created by symlinkDirectories so `git worktree remove` succeeds cleanly.
		for (const rel of opts.worktree.symlinkedDirectories ?? []) {
			const p = path.join(opts.worktree.dir, rel);
			const st = fs.lstatSync(p, { throwIfNoEntry: false });
			if (st?.isSymbolicLink()) fs.unlinkSync(p);
		}
		if (hookHandlers) {
			const hookResult = await hookHandlers.remove({
				repoCwd: opts.repoCwd,
				worktreePath: opts.worktree.dir,
				branch: opts.worktree.branch || undefined,
			});
			if (hookResult) {
				return hookResult.kind === "removed" ? { kind: "removed" } : { kind: "error", error: hookResult.error };
			}
		}
		const removeArgs = opts.force
			? ["worktree", "remove", "--force", opts.worktree.dir]
			: ["worktree", "remove", opts.worktree.dir];
		await git(opts.repoCwd, ...removeArgs);
		if (opts.deleteBranch !== false && opts.worktree.branch) {
			try {
				await git(opts.repoCwd, "branch", "-D", opts.worktree.branch);
			} catch {
				// Branch may already be removed or checked out elsewhere
			}
		}
		return { kind: "removed" };
	} catch (error) {
		return { kind: "error", error: errorMessage(error) };
	}
}

/** Lists all git worktrees attached to the repository containing `repoCwd`. */
export async function listWorktrees(repoCwd: string): Promise<WorktreeListEntry[]> {
	const raw = await git(repoCwd, "worktree", "list", "--porcelain");
	const entries: WorktreeListEntry[] = [];
	let current: Partial<WorktreeListEntry> = {};
	const flush = () => {
		if (current.dir) {
			entries.push({
				dir: current.dir,
				head: current.head ?? "",
				...(current.branch ? { branch: current.branch } : {}),
				...(current.bare ? { bare: true } : {}),
				...(current.detached ? { detached: true } : {}),
			});
		}
		current = {};
	};
	for (const line of raw.split(/\r?\n/)) {
		if (!line.trim()) {
			flush();
			continue;
		}
		if (line.startsWith("worktree ")) current.dir = line.slice("worktree ".length).trim();
		else if (line.startsWith("HEAD ")) current.head = line.slice("HEAD ".length).trim();
		else if (line.startsWith("branch ")) current.branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");
		else if (line === "bare") current.bare = true;
		else if (line === "detached") current.detached = true;
	}
	flush();
	return entries;
}

/** Builds `tmux new-window` arguments for opening a CLI session inside a created worktree (`--tmux`). */
export function buildTmuxWorktreeArgs(opts: {
	worktreeDir: string;
	windowName: string;
	command: readonly string[];
}): string[] {
	return ["new-window", "-c", opts.worktreeDir, "-n", opts.windowName, "--", ...opts.command];
}

const GITHUB_PR_URL = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)(?:[/?#].*)?$/i;
const GITLAB_MR_URL = /^https?:\/\/([^/\s]*gitlab[^/\s]*)\/(.+?)\/-\/merge_requests\/(\d+)(?:[/?#].*)?$/i;
const BITBUCKET_PR_URL =
	/^https?:\/\/(?:www\.)?bitbucket\.org\/([^/\s]+)\/([^/\s]+)\/pull-requests\/(\d+)(?:[/?#].*)?$/i;
const BARE_PR_NUMBER = /^#?(\d+)$/;

/** Parses a GitHub PR URL, GitLab MR URL, Bitbucket PR URL, or bare PR number (`123` / `#123`). */
export function parsePrRef(raw: string): PrRef | undefined {
	const trimmed = raw.trim();
	if (!trimmed) return undefined;
	const gh = GITHUB_PR_URL.exec(trimmed);
	if (gh) {
		const num = Number(gh[3]);
		return {
			provider: "github",
			owner: gh[1],
			repo: gh[2],
			number: num,
			url: `https://github.com/${gh[1]}/${gh[2]}/pull/${num}`,
		};
	}
	const gl = GITLAB_MR_URL.exec(trimmed);
	if (gl) {
		const num = Number(gl[3]);
		const parts = gl[2].split("/");
		return {
			provider: "gitlab",
			owner: parts.slice(0, -1).join("/") || undefined,
			repo: parts.at(-1),
			number: num,
			url: `https://${gl[1]}/${gl[2]}/-/merge_requests/${num}`,
		};
	}
	const bb = BITBUCKET_PR_URL.exec(trimmed);
	if (bb) {
		const num = Number(bb[3]);
		return {
			provider: "bitbucket",
			owner: bb[1],
			repo: bb[2],
			number: num,
			url: `https://bitbucket.org/${bb[1]}/${bb[2]}/pull-requests/${num}`,
		};
	}
	const bare = BARE_PR_NUMBER.exec(trimmed);
	if (bare) {
		return { provider: "github", number: Number(bare[1]), url: `#${bare[1]}` };
	}
	return undefined;
}

/** Returns true when a session's `prRef` matches a PR/MR URL, number, or branch query (used by `--from-pr` and `/resume`). */
export function matchesPrRef(candidate: PrRef | undefined, query: string): boolean {
	if (!candidate) return false;
	const parsed = parsePrRef(query);
	if (parsed) {
		if (parsed.url && !parsed.url.startsWith("#") && candidate.url.toLowerCase() === parsed.url.toLowerCase()) {
			return true;
		}
		if (parsed.number !== undefined && candidate.number === parsed.number) {
			if (parsed.url.startsWith("#")) return true;
			return candidate.provider === parsed.provider;
		}
	}
	const q = query.trim().toLowerCase();
	if (!q) return false;
	return (
		candidate.url.toLowerCase().includes(q) ||
		(candidate.branch !== undefined && candidate.branch.toLowerCase() === q)
	);
}

/** Resolves `--from-pr [value]` against local sessions (with optional `gh pr view` fallback for current branch / bare numbers). */
export async function resolveFromPr(opts: ResolveFromPrOptions): Promise<ResolveFromPrResult> {
	const rawValue = opts.value?.trim();
	let prRef = rawValue ? parsePrRef(rawValue) : undefined;

	const runGh =
		opts.ghRunner ??
		(async (args: string[], cwd: string) => {
			const { stdout } = await execFileAsync("gh", args, { cwd });
			return stdout;
		});

	if (!prRef || prRef.url.startsWith("#")) {
		try {
			const ghArgs = rawValue
				? ["pr", "view", rawValue.replace(/^#/, ""), "--json", "number,url,headRefName"]
				: ["pr", "view", "--json", "number,url,headRefName"];
			const rawJson = await runGh(ghArgs, opts.cwd);
			const data = JSON.parse(rawJson) as { number?: unknown; url?: unknown; headRefName?: unknown };
			if (typeof data.url === "string") {
				const parsedGh = parsePrRef(data.url);
				if (parsedGh) {
					prRef = {
						...parsedGh,
						...(typeof data.number === "number" ? { number: data.number } : {}),
						...(typeof data.headRefName === "string" ? { branch: data.headRefName } : {}),
					};
				}
			}
		} catch {
			// gh unavailable or not on a PR branch; proceed with local parsed ref if present
		}
	}

	if (!prRef) {
		return {
			kind: "not_found",
			reason: rawValue ? `Invalid PR reference "${rawValue}"` : "No PR found for current branch",
		};
	}

	const query = prRef.url.startsWith("#") && prRef.number !== undefined ? String(prRef.number) : prRef.url;
	const matched = opts.sessions.find((session) => {
		if (matchesPrRef(session.prRef, query)) return true;
		if (prRef.branch && session.prRef?.branch === prRef.branch) return true;
		return false;
	});

	if (matched) return { kind: "matched", session: matched, prRef };
	return { kind: "not_found", prRef, reason: `No session linked to PR ${prRef.url}` };
}
