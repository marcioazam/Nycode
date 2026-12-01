/**
 * Files a `bash` command changed inside a git repository, folded into the checkpoint set
 * (experimental.checkpointShellChanges, class B: off by default).
 *
 * Each bash call is bracketed by a cheap fingerprint of `git status --porcelain=v2` plus the stat of the files it
 * lists. A file whose entry changed enters the checkpoint like an edited one: its pre-command content becomes a
 * baseline commit in the shadow repo (hashed before the command ran for files already dirty, read from the real
 * repo's HEAD for clean ones), so /rewind restores it. A file the command created has no earlier content: it is only
 * listed, and /rewind removes it after the user confirms. The real repository's index and work tree are never
 * written, and nothing here restores a whole tree: other sessions may be editing the same directory.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { ExtensionContext } from "../../core/extensions/types.ts";
import {
	BASELINE_MESSAGE,
	fileStamp,
	isUnsafeCheckpointTarget,
	NO_KEEP_FILES,
	removalBlocker,
	YES_REMOVE_FILES,
} from "./checkpoints.ts";
import type { ShadowRepo } from "./shadow.ts";

/** Most files one bash call may add to the checkpoint set; a build that rewrites thousands is not tracked. */
const MAX_SHELL_FILES = 200;
/** Most dirty files hashed before a command: the cost bound of a very dirty work tree. */
const MAX_PRE_BLOBS = 200;
const HASH_CHUNK = 100;
const LISTED_FILES = 15;

/** The part of an exec result the fingerprint needs, so a caller can measure it with its own runner. */
export type GitRunner = (args: string[], cwd: string) => Promise<{ code: number; stdout: string }>;

/** Work-tree-relative path -> stat stamp (`absent`, or kind:mode:size:mtime). */
export type ShellFingerprint = Map<string, string>;

/** `git rev-parse --show-toplevel`, or undefined outside a repository. */
export async function repoTop(git: GitRunner, cwd: string): Promise<string | undefined> {
	const top = await git(["rev-parse", "--show-toplevel"], cwd);
	return top.code === 0 && top.stdout.trim() ? top.stdout.trim() : undefined;
}

/**
 * What a bash call is compared by: the paths `git status` lists under `cwd` (changed, staged or untracked), each
 * with its stat. Ignored files are not listed. Cost is one `git status` plus one lstat per listed path.
 */
export async function shellFingerprint(git: GitRunner, cwd: string, top: string): Promise<ShellFingerprint> {
	const status = await git(["status", "--porcelain=v2", "-z", "--untracked-files=all", "--", "."], cwd);
	const fingerprint: ShellFingerprint = new Map();
	if (status.code !== 0) return fingerprint;
	const realCwd = fs.realpathSync(cwd);
	for (const repoPath of statusPaths(status.stdout)) {
		const rel = cwdRelative(realCwd, top, repoPath);
		if (rel !== undefined) fingerprint.set(rel, fileStamp(path.join(top, repoPath)));
	}
	return fingerprint;
}

/** The paths of `git status --porcelain=v2 -z`, rename origins included. */
export function statusPaths(stdout: string): string[] {
	const tokens = stdout.split("\0");
	const paths: string[] = [];
	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i]!;
		switch (token[0]) {
			case "?":
				paths.push(token.slice(2));
				break;
			case "1":
				paths.push(afterFields(token, 8));
				break;
			case "2": {
				paths.push(afterFields(token, 9));
				const origin = tokens[++i];
				if (origin) paths.push(origin);
				break;
			}
			case "u":
				paths.push(afterFields(token, 10));
				break;
		}
	}
	return paths;
}

/** The text after the first `count` space-separated fields (the path, which may itself hold spaces). */
function afterFields(line: string, count: number): string {
	let at = 0;
	for (let i = 0; i < count; i++) at = line.indexOf(" ", at) + 1;
	return line.slice(at);
}

function cwdRelative(realCwd: string, top: string, repoPath: string): string | undefined {
	const rel = path.relative(realCwd, path.join(top, repoPath));
	if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) return undefined;
	return rel.split(path.sep).join("/");
}

const isRegular = (stamp: string | undefined): stamp is string => stamp?.startsWith("f:") === true;

interface PreRun {
	stamps: ShellFingerprint;
	/** Shadow-store blob of each dirty regular file as it was before the command. */
	blobs: Map<string, string>;
}

export class ShellChanges {
	private readonly shadow: ShadowRepo;
	private readonly runs = new Map<string, PreRun>();
	// undefined: not asked yet; null: cwd is not inside a git repository.
	private top: string | null | undefined;
	private objectsBorrowed = false;
	// Work-tree-relative file -> its stamp right after the command that created it.
	private created = new Map<string, string>();

	constructor(shadow: ShadowRepo) {
		this.shadow = shadow;
	}

	/** Forget per-session state (a new session starts on this instance in RPC mode). */
	reset(): void {
		this.runs.clear();
		this.top = undefined;
		this.objectsBorrowed = false;
		this.created.clear();
	}

	hasCreated(): boolean {
		return this.created.size > 0;
	}

	/** Hand over the files bash created since the last call (work-tree-relative), each with its stamp. */
	takeCreated(): Record<string, string> {
		const taken = Object.fromEntries(this.created);
		this.created = new Map();
		return taken;
	}

	/** Fingerprint before a bash call, and hash the files that are already dirty so their content survives it. */
	async before(toolCallId: string, cwd: string): Promise<void> {
		// Without a run in flight there is no checkpoint a baseline could join.
		if (!this.shadow.runRef || !this.shadow.shadowDir) return;
		const top = await this.repoTopOf(cwd);
		if (!top) return;
		const stamps = await shellFingerprint(this.runner, cwd, top);
		this.runs.set(toolCallId, { stamps, blobs: await this.hashDirty(stamps) });
	}

	/** Compare with the fingerprint taken before, and fold the changed files into the checkpoint set. */
	async after(toolCallId: string, cwd: string): Promise<void> {
		const pre = this.runs.get(toolCallId);
		this.runs.delete(toolCallId);
		if (!pre || !this.top) return;
		const post = await shellFingerprint(this.runner, cwd, this.top);
		let tracked = 0;
		for (const rel of new Set([...pre.stamps.keys(), ...post.keys()])) {
			const before = pre.stamps.get(rel);
			if (before !== undefined && before === post.get(rel)) continue;
			if (tracked >= MAX_SHELL_FILES) break;
			if (await this.track(rel, cwd, before, post.get(rel), pre.blobs.get(rel))) tracked++; // NOSONAR typescript:S9382 - git index lock forbids parallel index writes
		}
	}

	private readonly runner: GitRunner = (args, cwd) => this.shadow.git(args, cwd);

	private async repoTopOf(cwd: string): Promise<string | undefined> {
		if (this.top === undefined) this.top = (await repoTop(this.runner, cwd)) ?? null;
		return this.top ?? undefined;
	}

	private async hashDirty(stamps: ShellFingerprint): Promise<Map<string, string>> {
		const blobs = new Map<string, string>();
		const files = [...stamps]
			.filter(([rel, stamp]) => isRegular(stamp) && !this.shadow.touched.has(this.absolute(rel)))
			.map(([rel]) => rel)
			.slice(0, MAX_PRE_BLOBS);
		for (let i = 0; i < files.length; i += HASH_CHUNK) {
			const chunk = files.slice(i, i + HASH_CHUNK);
			// --no-filters: the shadow must hold the bytes on disk, not a clean/smudge conversion.
			const hashed = await this.shadow.gitShadow(["hash-object", "-w", "--no-filters", "--", ...chunk]); // NOSONAR typescript:S9382 - sequential keeps the arg list and memory bounded
			const ids = hashed.stdout.split("\n").filter(Boolean);
			if (hashed.code !== 0 || ids.length !== chunk.length) continue;
			for (const [n, rel] of chunk.entries()) blobs.set(rel, ids[n]!);
		}
		return blobs;
	}

	private absolute(rel: string): string {
		return path.resolve(this.shadow.workTree ?? "", rel);
	}

	/** True when `rel` joined the checkpoint set with a baseline. */
	private async track(
		rel: string,
		cwd: string,
		before: string | undefined,
		after: string | undefined,
		preBlob: string | undefined,
	): Promise<boolean> {
		const workTree = this.shadow.workTree;
		const file = this.absolute(rel);
		if (this.created.has(rel)) {
			// Created by an earlier command of this checkpoint and changed again by bash: the stamp follows it.
			if (isRegular(after)) this.created.set(rel, after);
			return false;
		}
		if (!workTree || this.shadow.touched.has(file) || isUnsafeCheckpointTarget(workTree, rel, file)) return false;
		if (before === undefined) {
			const head = await this.headEntry(rel, cwd);
			if (head) return this.commitBaseline(rel, file, head);
		}
		if (before === undefined || before === "absent") {
			// Not on disk before the command (new, or deleted by the user and recreated): nothing to restore it to.
			if (isRegular(after)) this.created.set(rel, after);
			return false;
		}
		if (!preBlob || !isRegular(before)) return false;
		return this.commitBaseline(rel, file, { mode: before.split(":")[1]!, blob: preBlob });
	}

	/** The mode and blob HEAD holds for a path, relative to `cwd`. */
	private async headEntry(rel: string, cwd: string): Promise<{ mode: string; blob: string } | undefined> {
		const listed = await this.shadow.git(["--literal-pathspecs", "ls-tree", "-z", "HEAD", "--", rel], cwd);
		const match = /^(\d+) blob ([0-9a-f]+)\t/.exec(listed.stdout);
		if (listed.code !== 0 || !match) return undefined;
		// The blob lives in the real repo's object store; the shadow reads it through an alternate.
		return (await this.borrowObjects(cwd)) ? { mode: match[1]!, blob: match[2]! } : undefined;
	}

	/** Let the shadow repo read the real repository's objects (read-only), so a HEAD blob can join a shadow commit. */
	private async borrowObjects(cwd: string): Promise<boolean> {
		if (this.objectsBorrowed) return true;
		const located = await this.shadow.git(["rev-parse", "--path-format=absolute", "--git-path", "objects"], cwd);
		if (located.code !== 0 || !this.shadow.shadowDir) return false;
		const objects = located.stdout.trim();
		const alternates = path.join(this.shadow.shadowDir, "objects", "info", "alternates");
		const known = fs.existsSync(alternates) ? fs.readFileSync(alternates, "utf8").split("\n").filter(Boolean) : [];
		if (!known.includes(objects)) {
			fs.mkdirSync(path.dirname(alternates), { recursive: true });
			fs.writeFileSync(alternates, `${[...known, objects].join("\n")}\n`);
		}
		this.objectsBorrowed = true;
		return true;
	}

	/** Same shape as the baseline an edit tool takes: a commit that adds the file, then the run's ref moves to it. */
	private async commitBaseline(
		rel: string,
		file: string,
		entry: { mode: string; blob: string } | undefined,
	): Promise<boolean> {
		const runRef = this.shadow.runRef;
		if (!entry || !runRef) return false;
		const staged = await this.shadow.gitShadow([
			"update-index",
			"--add",
			"--cacheinfo",
			`${entry.mode},${entry.blob},${rel}`,
		]);
		if (staged.code !== 0) return false;
		if ((await this.shadow.commitShadow([], BASELINE_MESSAGE)).code !== 0) return false;
		const sha = await this.shadow.gitShadow(["rev-parse", "HEAD"]);
		if (sha.code !== 0) return false;
		await this.shadow.gitShadow(["update-ref", runRef, sha.stdout.trim()]);
		this.shadow.touched.add(file);
		return true;
	}
}

/**
 * Remove the files bash created after a checkpoint, once the user confirms the list. Without a UI they stay:
 * deleting files nobody saw listed is never the default. A file edited since its creating command (its stamp
 * differs) or reached through a symlink stays too, and the user is told.
 */
export async function removeShellCreated(
	ctx: Pick<ExtensionContext, "ui" | "hasUI">,
	workTree: string,
	files: readonly string[],
	stamps: Readonly<Record<string, string>>,
): Promise<void> {
	const existing = files.filter((rel) => fs.existsSync(path.join(workTree, rel)));
	if (existing.length === 0 || !ctx.hasUI) return;
	const listed = existing.slice(0, LISTED_FILES).map((rel) => `  ${rel}`);
	if (existing.length > LISTED_FILES) listed.push(`  … e mais ${existing.length - LISTED_FILES}`);
	const choice = await ctx.ui.select(
		`Remover os arquivos criados por comandos bash depois deste ponto?\n${listed.join("\n")}`,
		[YES_REMOVE_FILES, NO_KEEP_FILES],
	);
	if (choice !== YES_REMOVE_FILES) return;
	// Checked now, after the dialog: the user may have taken a while and another session shares the directory.
	let removed = 0;
	for (const rel of existing) {
		const blocker = removalBlocker(workTree, rel, stamps[rel]);
		if (blocker) {
			ctx.ui.notify(`Arquivo mantido (${blocker}): ${rel}`, "warning");
			continue;
		}
		fs.rmSync(path.join(workTree, rel), { force: true });
		removed++;
	}
	if (removed > 0) ctx.ui.notify(`Arquivos criados por comandos bash removidos: ${removed}`, "info");
}
