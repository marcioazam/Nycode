/**
 * Upward search for project configuration, shared across extensions.
 *
 * Claude anchors project config (.claude/*, .mcp.json, CLAUDE.local.md) at the
 * project root, so a session started in a subdirectory must still find it. The
 * walk runs from cwd up to the repository root and no further: without the bound,
 * config planted in a world-writable ancestor such as /tmp would be offered to
 * every session beneath it. With no project marker the extent is unknown, so only
 * cwd is considered. The project-approval walk uses the same markers, so whatever
 * these find is exactly what that walk gated.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

/** The project root marker. `.git` is a file in worktrees and submodules, a directory
 * in an ordinary clone.
 *
 * Only `.git`: a package.json marker would make every package of a monorepo its own
 * project (its own memory directory, settings.local.json and trust decision), and a
 * repository can add a package.json wherever it likes, so a marker it
 * controls is a marker it can move. Claude's project is the repository. */
export const ROOT_MARKERS = [".git"];

/** Project root at or above `from`, or undefined outside a repository. */
export function repoRoot(from: string): string | undefined {
	const root = gitRoot(from);
	if (root === undefined) return undefined;
	return mainCheckout(root);
}

/** The root of the checkout a session runs in, or `from` itself outside one. `/`-rooted
 * `allowed-tools` path rules anchor there, and a hook from the repository's
 * settings.local.json gets it as CLAUDE_PROJECT_DIR. In a worktree that is the worktree, not the main checkout repoRoot
 * resolves to: right for shared state (settings.local.json, auto memory), wrong here, where
 * a hook script or a rule anchor must land in the tree the session is editing. */
export function checkoutRoot(from: string): string {
	return gitRoot(from) ?? from;
}

/** Whether two paths are the same file or directory once symlinks resolve. A session at
 * `$HOME` is compared with the user config directory; comparing by realpath also catches a
 * stow-style symlinked directory. */
export function sameLocation(a: string, b: string): boolean {
	const resolve = (target: string): string => {
		try {
			return fs.realpathSync(target);
		} catch {
			return path.resolve(target);
		}
	};
	return resolve(a) === resolve(b);
}

/** The git checkout at or above `from`, or undefined outside one.
 *
 * Narrower than repoRoot on purpose: repoRoot resolves a worktree to its main checkout,
 * which is the right key for shared state (settings.local.json, auto memory) but is a
 * sibling of the worktree, never an ancestor. The upward walks above bound themselves
 * here instead, since a boundary that is not on the path from cwd to / is never reached
 * and the walk would run on to the filesystem root. `.git` cannot be committed into a
 * repository, so it is not a marker the repository can add to move its own key.
 */
export function gitRoot(from: string): string | undefined {
	let currentDir = from;
	while (true) {
		if (fs.existsSync(path.join(currentDir, ".git"))) return currentDir;
		const parentDir = path.dirname(currentDir);
		if (parentDir === currentDir) return undefined;
		currentDir = parentDir;
	}
}

/** Maximum byte size for a `.git` worktree pointer or worktree `gitdir` file.
 * Both hold a single filesystem path (`gitdir: <path>` or `<path>`), so larger files
 * are malformed or attacker-planted and must not be read unboundedly into memory. */
const MAX_GITDIR_BYTES = 4096;

/** First line of a small regular file, or undefined when absent, non-regular, or over MAX_GITDIR_BYTES. */
function readSmallFirstLine(filePath: string): string | undefined {
	let fd: number | undefined;
	try {
		const pre = fs.statSync(filePath);
		if (!pre.isFile() || pre.size > MAX_GITDIR_BYTES) return undefined;
		fd = fs.openSync(filePath, "r");
		const stat = fs.fstatSync(fd);
		if (!stat.isFile() || stat.size > MAX_GITDIR_BYTES) return undefined;
		const buf = Buffer.allocUnsafe(MAX_GITDIR_BYTES + 1);
		let total = 0;
		while (total < buf.length) {
			const n = fs.readSync(fd, buf, total, buf.length - total, total);
			if (n === 0) break;
			total += n;
		}
		if (total > MAX_GITDIR_BYTES) return undefined;
		const text = buf.toString("utf-8", 0, total);
		const nl = text.indexOf("\n");
		return nl === -1 ? text : text.slice(0, nl);
	} catch {
		return undefined;
	} finally {
		if (fd !== undefined) {
			try {
				fs.closeSync(fd);
			} catch {
				// ignore close failure
			}
		}
	}
}

/** Resolved linked-worktree metadata when `root/.git` is a valid back-verified worktree pointer. */
function resolveLinkedWorktree(root: string): { mainCheckout: string; name: string } | undefined {
	const dotGit = path.join(root, ".git");
	const firstLine = readSmallFirstLine(dotGit);
	if (firstLine === undefined) return undefined;
	// Parsed rather than matched: the file is one `gitdir: <path>` line, and a regex
	// over an arbitrary-length path is a backtracking cost for nothing.
	const prefix = "gitdir:";
	if (!firstLine.startsWith(prefix)) return undefined;
	const target = firstLine.slice(prefix.length).trim();
	if (!target) return undefined;
	// <main>/.git/worktrees/<name> -> <main>
	const worktreeDir = path.resolve(root, target);
	const marker = `${path.sep}.git${path.sep}worktrees${path.sep}`;
	const cut = worktreeDir.lastIndexOf(marker);
	if (cut === -1) return undefined;
	// The .git file is attacker-writable: an unpacked archive can ship one naming any
	// directory, and following it as text moved the repository root, and with it the
	// CLAUDE.md import boundary, to wherever it pointed.
	if (!pointsBackAt(worktreeDir, dotGit)) return undefined;
	const name = path.basename(worktreeDir);
	return name ? { mainCheckout: worktreeDir.slice(0, cut), name } : undefined;
}

/** The main checkout for a git directory.
 *
 * A worktree carries a `.git` FILE holding `gitdir: <main>/.git/worktrees/<name>`, so
 * resolving it gives the checkout the repository's state actually belongs to. Claude
 * reads settings.local.json from "the file at the main checkout's root" and shares one
 * auto memory directory across "all worktrees and subdirectories within the same repo",
 * so a worktree is not its own project. An unreadable or unexpected `.git` file leaves
 * the directory as its own root, which is the safe direction. */
function mainCheckout(root: string): string {
	return resolveLinkedWorktree(root)?.mainCheckout ?? root;
}

/** git's name for the linked worktree `from` sits in, or undefined outside a linked worktree
 * (main checkouts, git submodules whose `.git` points into `.git/modules/`, and forged pointers). */
export function linkedWorktreeName(from: string): string | undefined {
	const root = gitRoot(from);
	return root === undefined ? undefined : resolveLinkedWorktree(root)?.name;
}

/** Whether a worktree's admin directory names `dotGit` as its worktree. git writes
 * `<main>/.git/worktrees/<name>/gitdir` holding the path of the worktree's `.git` file
 * (relative to that directory since git 2.48), and nothing outside an archive can be made
 * to. Compared by realpath: git records the real path, a session cwd may be a symlink. */
function pointsBackAt(worktreeDir: string, dotGit: string): boolean {
	const line = readSmallFirstLine(path.join(worktreeDir, "gitdir"));
	if (line === undefined) return false;
	try {
		return fs.realpathSync(path.resolve(worktreeDir, line.trim())) === fs.realpathSync(dotGit);
	} catch {
		return false;
	}
}

/** D-62: the home directory is never a project, so a walk that reaches it (a session started there, or a dotfiles
 * repository rooted there) finds no project configuration in it; the user scope is the Nycode agent directory. */
export function isHome(dir: string): boolean {
	return path.resolve(dir) === path.resolve(os.homedir());
}

/** The stat of `relative` under `dir` for a project walk, null when absent or when `dir` is the home directory. */
function projectStat(dir: string, relative: string): fs.Stats | null {
	return isHome(dir) ? null : statOf(path.join(dir, relative));
}

function statOf(target: string): fs.Stats | null {
	try {
		return fs.statSync(target);
	} catch {
		return null;
	}
}

function findNearest(cwd: string, relative: string, wantDir: boolean): string | null {
	const boundary = gitRoot(cwd) ?? cwd;
	let currentDir = cwd;
	while (true) {
		const stat = projectStat(currentDir, relative);
		if (stat && (wantDir ? stat.isDirectory() : stat.isFile())) return path.join(currentDir, relative);

		if (currentDir === boundary) return null;
		const parentDir = path.dirname(currentDir);
		if (parentDir === currentDir) return null;
		currentDir = parentDir;
	}
}

/** Nearest `relative` directory at or above `cwd`, stopping at the repository root. */
export function findNearestDir(cwd: string, relative: string): string | null {
	return findNearest(cwd, relative, true);
}

/** Nearest `relative` file at or above `cwd`, stopping at the repository root. */
export function findNearestFile(cwd: string, relative: string): string | null {
	return findNearest(cwd, relative, false);
}

/** Every `relative` directory between cwd and the repository root, nearest first,
 * matching Claude's "every .claude/<kind> between the working directory and the
 * repository root" discovery where the entry closest to cwd wins a name clash. */
export function ancestorDirs(cwd: string, relative: string): string[] {
	const boundary = gitRoot(cwd) ?? cwd;
	const found: string[] = [];
	let currentDir = cwd;
	while (true) {
		if (projectStat(currentDir, relative)?.isDirectory()) found.push(path.join(currentDir, relative));
		if (currentDir === boundary) break;
		const parentDir = path.dirname(currentDir);
		if (parentDir === currentDir) break;
		currentDir = parentDir;
	}
	return found;
}

/** Every `relative` file between the repository root and cwd, ordered root first,
 * matching Claude's root-down ordering for hierarchy-loaded context. */
export function ancestorFiles(cwd: string, relative: string): string[] {
	const boundary = gitRoot(cwd) ?? cwd;
	const found: string[] = [];
	let currentDir = cwd;
	while (true) {
		if (projectStat(currentDir, relative)?.isFile()) found.push(path.join(currentDir, relative));
		if (currentDir === boundary) break;
		const parentDir = path.dirname(currentDir);
		if (parentDir === currentDir) break;
		currentDir = parentDir;
	}
	return found.reverse();
}
