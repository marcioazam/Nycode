import type { ExecutionEnv, FileWatcher, WatchTarget } from "@nycode/durable/env";
import type { Context } from "@p2/app/v1";
import { Confined } from "./confined.ts";
import { WorkspaceFiles } from "./files.ts";
import { GitRunner } from "./git.ts";
import { commit, commitDiff, diff, fileAt, files, log, type QueryHost, search, status } from "./git-queries.ts";
import type { WorkspaceBytes, WorkspaceQuery, WorkspaceResult, WorkspaceUpload } from "./protocol.ts";

/** Folders the working tree's watch skips at any depth. */
const WATCH_EXCLUDED = [".git", "node_modules"];
/**
 * Most directories the working tree's watch covers. Every change rescans the whole watched tree (and on Linux each
 * directory is one watch), so a larger tree, such as a home folder, gets only its root's own entries watched.
 */
const WATCH_DIRECTORIES = 2000;

// Read-only, bounded views of one execution environment's working directory, composed
// of the confined access (confined.ts), the file operations (files.ts) and the git
// queries (git-queries.ts) that share one runner (git.ts).
export class Workspace {
	readonly env: ExecutionEnv;
	private readonly confined: Confined;
	private readonly runner: GitRunner;
	private readonly operator: WorkspaceFiles;
	private readonly host: QueryHost;

	constructor(env: ExecutionEnv) {
		this.env = env;
		this.confined = new Confined(env);
		this.runner = new GitRunner(env, (context) => this.confined.canonicalRoot(context));
		this.operator = new WorkspaceFiles(this.confined, this.runner);
		this.host = {
			git: this.runner,
			env,
			resolve: (path, context) => this.confined.resolve(path, context),
			canonicalRoot: (context) => this.confined.canonicalRoot(context),
		};
	}

	/** Every query but `place`, which the worker answers (where it opened this workspace). */
	async query(query: Exclude<WorkspaceQuery, { kind: "place" }>, context: Context): Promise<WorkspaceResult> {
		switch (query.kind) {
			case "list":
				return this.operator.list(query.path, context);
			case "file":
				return query.commit
					? fileAt(this.host, query.commit, query.path, context)
					: this.operator.file(query.path, context);
			case "log":
				return log(this.host, query.skip, query.limit, context);
			case "commit":
				return commit(this.host, query.commit, context);
			case "status":
				return status(this.host, context);
			case "files":
				return files(this.host, context);
			case "search":
				return search(this.host, query, context);
			case "diff":
				return query.commit
					? commitDiff(this.host, query.commit, query.path, query.full === true, context, query.context)
					: diff(this.host, query.path, query.full === true, context, query.context);
		}
	}

	/** Up to one chunk of bytes. `end` is inclusive; `suffix` reads the last bytes. */
	async read(
		path: string,
		range: { start?: number; end?: number; suffix?: number },
		context: Context,
	): Promise<WorkspaceBytes> {
		return this.operator.read(path, range, context);
	}

	/**
	 * One chunk of an upload into a folder: chunks append to a hidden temporary file
	 * in that folder, renamed into place by the final one. Existing files are never
	 * overwritten.
	 */
	async write(upload: WorkspaceUpload, context: Context): Promise<void> {
		return this.operator.write(upload, context);
	}

	/**
	 * Watch the working tree (without .git internals and node_modules) plus the
	 * repository's HEAD and index, which commits and staging change. A linked worktree
	 * (or a directory below the repository root) has them in a git directory elsewhere,
	 * and its config in the main repository's.
	 */
	async watch(onChange: () => void, context: Context): Promise<FileWatcher | undefined> {
		const root = await this.confined.canonicalRoot(context);
		const located = await this.runner
			.capture(["git", "rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], 8192, context)
			.catch(() => undefined);
		const [gitDir, commonDir] = located?.exitCode === 0 ? located.stdout.split("\n").map((line) => line.trim()) : [];
		const git = gitDir || `${root === "/" ? "" : root}/.git`;
		const config = `${commonDir || git}/config`;
		// Counted in the runner's watchers from start until closed or failed: a failed watcher reports nothing more.
		const state = { open: false };
		const stop = () => {
			if (!state.open) return;
			state.open = false;
			this.runner.watchClosed();
		};
		const tree = await this.watchTargets(root, context);
		context.abortSignal?.throwIfAborted();
		const result = await this.env.watch(
			[...tree, { path: `${git}/HEAD` }, { path: `${git}/index` }, { path: config }],
			(change) => {
				this.runner.invalidateFilters();
				if (change.kind === "failed") stop();
				else onChange();
			},
			context,
		);
		if (!result.ok) return undefined;
		const watcher = result.value;
		state.open = true;
		this.runner.watchOpened();
		return {
			mode: watcher.mode,
			stop: async (stopping) => {
				stop();
				await watcher.stop(stopping);
			},
		};
	}

	/**
	 * The working tree's watch targets: the root recursively, or its own entries only for a tree over
	 * `WATCH_DIRECTORIES` folders. Counted with a walk first (stopping at the bound, and when the watch is abandoned), as
	 * the watcher would scan it.
	 */
	private async watchTargets(root: string, context: Context): Promise<WatchTarget[]> {
		const queue = [root];
		let counted = 0;
		for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
			context.abortSignal?.throwIfAborted();
			const listed = await this.env.listDir(next, context);
			if (!listed.ok) continue;
			for (const entry of listed.value) {
				if (entry.kind !== "directory" || WATCH_EXCLUDED.includes(entry.name)) continue;
				if (++counted > WATCH_DIRECTORIES) return [{ path: root }];
				queue.push(`${next === "/" ? "" : next}/${entry.name}`);
			}
		}
		return [{ path: root, recursive: true, exclude: { names: WATCH_EXCLUDED } }];
	}
}
