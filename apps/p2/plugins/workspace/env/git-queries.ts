import type { ExecutionEnv, FileInfo } from "@nycode/durable/env";
import type { Context } from "@p2/app/v1";
import { firstLine, type GitRunner } from "./git.ts";
import {
	WORKSPACE_TEXT_LIMIT,
	type WorkspaceChange,
	type WorkspaceCommit,
	type WorkspaceMatch,
	type WorkspaceQuery,
	type WorkspaceResult,
	workspaceGlobs,
	workspacePath,
} from "./protocol.ts";

const STATUS_LIMIT = 5000;
const STATUS_BYTES = 1024 * 1024;
const DIFF_BYTES = 512 * 1024;
const UNTRACKED_BYTES = 256 * 1024;
const SEARCH_BYTES = 256 * 1024;
const SEARCH_LIMIT = 500;
const LOG_BYTES = 512 * 1024;
const FILES_LIMIT = 50_000;
const FILES_BYTES = 4 * 1024 * 1024;
const WALK_DIRECTORIES = 5000;
/** Entries the walk reads from one directory; beyond it the directory is cut in its own (unsorted) order. */
const WALK_DIRECTORY_ENTRIES = 2 * FILES_LIMIT;

/** What the repository queries need beyond git: the environment for walks and file reads, and confined paths. */
export type QueryHost = {
	git: GitRunner;
	env: ExecutionEnv;
	resolve: (path: string, context: Context) => Promise<string>;
	canonicalRoot: (context: Context) => Promise<string>;
};

function field(record: string, index: number): string {
	// Space-separated fields before the path; the path itself may contain spaces.
	let position = 0;
	for (let count = 0; count < index; count++) position = record.indexOf(" ", position) + 1;
	return record.slice(position);
}

/** UTF-8 text, or undefined for binary content (NUL bytes or invalid UTF-8). */
export function decodeText(bytes: Uint8Array, truncated: boolean): string | undefined {
	if (bytes.subarray(0, 8192).includes(0)) return undefined;
	// A cut inside a multi-byte character is not binary; drop up to three trailing bytes.
	for (let drop = 0; drop <= (truncated ? 3 : 0); drop++) {
		try {
			return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, bytes.length - drop));
		} catch {}
	}
	return undefined;
}

/**
 * Changes below the root, with paths relative to it: git reports them relative to the repository's top level, which
 * is above the root when the root is a folder inside a repository (`~/repo/apps/web`).
 */
export async function status(host: QueryHost, context: Context): Promise<WorkspaceResult> {
	const located = await host.git.git(["rev-parse", "--show-prefix"], 8192, context);
	const prefix = located.exitCode === 0 ? located.stdout.trim() : "";
	const below = (path: string) => (prefix && path.startsWith(prefix) ? path.slice(prefix.length) : path);
	const run = await host.git.git(
		[
			"status",
			"--porcelain=v2",
			"-z",
			"--branch",
			// List files inside new folders; `normal` reports only the folder, which has no diff.
			"--untracked-files=all",
			"--ignore-submodules=dirty",
			"--no-ahead-behind",
			"--",
			".",
		],
		STATUS_BYTES,
		context,
	);
	if (run.exitCode !== 0) {
		const reason = firstLine(run.stderr);
		return { kind: "status", repo: false, ...(reason === undefined ? {} : { reason }) };
	}
	const records = run.stdout.split("\0");
	const changes: WorkspaceChange[] = [];
	let branch: string | undefined;
	let head: string | undefined;
	// Only complete records count: output stopped at the cap may end mid-record.
	const complete = run.truncated ? records.slice(0, -1) : records;
	for (let index = 0; index < complete.length; index++) {
		const record = complete[index] ?? "";
		if (record.startsWith("# branch.head ")) branch = record.slice(14);
		else if (record.startsWith("# branch.oid ")) head = record.slice(13);
		else if (record.startsWith("1 ")) changes.push({ status: record.slice(2, 4), path: below(field(record, 8)) });
		else if (record.startsWith("2 ")) {
			changes.push({
				status: record.slice(2, 4),
				path: below(field(record, 9)),
				from: below(complete[index + 1] ?? ""),
			});
			index++;
		} else if (record.startsWith("u ")) changes.push({ status: record.slice(2, 4), path: below(field(record, 10)) });
		else if (record.startsWith("? ")) changes.push({ status: "??", path: below(record.slice(2)) });
		if (changes.length >= STATUS_LIMIT) break;
	}
	return {
		kind: "status",
		repo: true,
		...(branch && branch !== "(detached)" ? { branch } : {}),
		...(head && head !== "(initial)" ? { head } : {}),
		changes,
		truncated: run.truncated || changes.length >= STATUS_LIMIT,
	};
}

/**
 * Every file below the root, for the name filter. In a repository: tracked and untracked files without ignored ones,
 * as Quick Open skips them. Elsewhere (or without git): a walk of the directory, skipping `.git` and `node_modules`
 * folders and not following symlinks.
 *
 * The walk is breadth first with each directory's entries in name order (UTF-16 code units; byte order for names
 * without astral characters, as nycode-env's `listDir` and `listFiles`), so a truncated walk keeps the same files on
 * every filesystem: shallow directories, and earlier names among siblings. Directory order (`openDirReader`) is
 * the filesystem's hash or creation order and would keep an arbitrary subset.
 */
export async function files(host: QueryHost, context: Context): Promise<WorkspaceResult> {
	const root = await host.canonicalRoot(context);
	const base = root === "/" ? "" : root;
	const run = await host.git
		.git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], FILES_BYTES, context)
		.catch(() => undefined);
	if (run && (run.exitCode === 0 || run.truncated)) {
		// The text after the last NUL is empty, or a record cut at the output cap. Unmerged files repeat.
		const records = run.stdout.split("\0").slice(0, -1);
		const paths = [...new Set(records)];
		return {
			kind: "files",
			paths: paths.slice(0, FILES_LIMIT),
			truncated: run.truncated || paths.length > FILES_LIMIT,
		};
	}
	const paths: string[] = [];
	const queue = [""];
	let truncated = false;
	for (let index = 0; index < queue.length && !truncated; index++) {
		if (index >= WALK_DIRECTORIES) {
			truncated = true;
			break;
		}
		const relative = queue[index] ?? "";
		const absolute = relative ? `${base}/${relative}` : root;
		const opened = await host.env.openDirReader(absolute, context);
		if (!opened.ok) continue;
		const entries: FileInfo[] = [];
		try {
			for (;;) {
				const page = await opened.value.next(500, context);
				if (!page.ok) break;
				entries.push(...page.value.entries);
				if (entries.length > WALK_DIRECTORY_ENTRIES) {
					truncated = true;
					entries.length = WALK_DIRECTORY_ENTRIES;
					break;
				}
				if (page.value.done) break;
			}
		} finally {
			void opened.value.close(context);
		}
		entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
		for (const entry of entries) {
			const path = relative ? `${relative}/${entry.name}` : entry.name;
			if (entry.kind !== "directory") paths.push(path);
			else if (entry.name !== ".git" && entry.name !== "node_modules") queue.push(path);
			if (paths.length > FILES_LIMIT) {
				truncated = true;
				paths.length = FILES_LIMIT;
				break;
			}
		}
	}
	return { kind: "files", paths, truncated };
}

/**
 * Literal, smart-case (case-insensitive unless the text has capitals) search of text
 * files below `path`, tracked and untracked, skipping ignored files. Outside a
 * repository it searches the directory itself. Include/exclude globs relative to
 * `path` become case-insensitive glob pathspecs; a pattern also matches everything
 * below a folder it matches. Includes are alternatives; excludes apply to all.
 */
export async function search(
	host: QueryHost,
	query: Extract<WorkspaceQuery, { kind: "search" }>,
	context: Context,
): Promise<WorkspaceResult> {
	const { text, path } = query;
	if (path) await host.resolve(path, context);
	const include = workspaceGlobs(query.include ?? "");
	const exclude = workspaceGlobs(query.exclude ?? "");
	if (!include || !exclude) throw new Error("Invalid file pattern");
	// Every pathspec carries explicit magic, so the scope path itself stays literal.
	const base = path ? `${path.replace(/[*?[\\]/g, "\\$&")}/` : "";
	const specs = (patterns: string[], magic: string) =>
		patterns.flatMap((pattern) => [`:(${magic})${base}${pattern}`, `:(${magic})${base}${pattern}/**`]);
	const pathspecs = [
		...(include.length ? specs(include, "glob,icase") : path ? [`:(literal)${path}`] : []),
		...specs(exclude, "glob,icase,exclude"),
	];
	const args = [
		"grep",
		"-n",
		"-z",
		"-I",
		"-F",
		"--no-color",
		"--no-textconv",
		"--exclude-standard",
		"-m",
		"20",
		...(text === text.toLowerCase() ? ["-i"] : []),
		"-e",
		text,
		"--",
		...pathspecs,
	];
	const grep = async (mode: string) => {
		let run = await host.git.git(["grep", mode, ...args.slice(1)], SEARCH_BYTES, context);
		// Git before 2.38 has no grep -m. Keep the byte/time limits and cap each file below instead.
		if (run.exitCode === 129 && run.stderr.includes("unknown switch `m'")) {
			args.splice(args.indexOf("-m"), 2);
			run = await host.git.git(["grep", mode, ...args.slice(1)], SEARCH_BYTES, context);
		}
		return run;
	};
	let run = await grep("--untracked");
	// Not a repository: search the directory itself.
	if (run.exitCode === 128) run = await grep("--no-index");
	if (run.exitCode > 1) throw new Error(firstLine(run.stderr) ?? "Search failed");
	const matches: WorkspaceMatch[] = [];
	const perFile = new Map<string, number>();
	// Records are path NUL line NUL text LF; a cut record at the output cap is dropped.
	let position = 0;
	while (matches.length < SEARCH_LIMIT) {
		const pathEnd = run.stdout.indexOf("\0", position);
		const lineEnd = pathEnd < 0 ? -1 : run.stdout.indexOf("\0", pathEnd + 1);
		const textEnd = lineEnd < 0 ? -1 : run.stdout.indexOf("\n", lineEnd + 1);
		if (textEnd < 0) break;
		const matchPath = run.stdout.slice(position, pathEnd);
		const count = perFile.get(matchPath) ?? 0;
		if (count < 20) {
			matches.push({
				path: matchPath,
				line: Number(run.stdout.slice(pathEnd + 1, lineEnd)),
				text: run.stdout.slice(lineEnd + 1, textEnd).slice(0, 300),
			});
			perFile.set(matchPath, count + 1);
		}
		position = textEnd + 1;
	}
	return {
		kind: "search",
		text,
		path,
		matches,
		truncated: run.truncated || matches.length >= SEARCH_LIMIT,
	};
}

/** The current branch's commits, newest first, with unpushed ones marked when there is an upstream. */
export async function log(host: QueryHost, skip: number, limit: number, context: Context): Promise<WorkspaceResult> {
	const run = await host.git.git(
		["log", "-z", "--format=%H%x1f%h%x1f%an%x1f%at%x1f%s", `--skip=${skip}`, "-n", String(limit + 1), "HEAD", "--"],
		LOG_BYTES,
		context,
	);
	if (run.exitCode !== 0) return { kind: "log", commits: [], more: false };
	const records = run.stdout.split("\0").filter(Boolean);
	if (run.truncated) records.pop();
	const upstream = await host.git.git(
		["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"],
		4096,
		context,
	);
	let unpushed: Set<string> | undefined;
	if (upstream.exitCode === 0) {
		const ahead = await host.git.git(
			["rev-list", "-n", "5000", "HEAD", "--not", "@{upstream}", "--"],
			LOG_BYTES,
			context,
		);
		if (ahead.exitCode === 0) unpushed = new Set(ahead.stdout.split("\n").filter(Boolean));
	}
	const commits = records.slice(0, limit).map((record): WorkspaceCommit => {
		const [hash = "", short = "", author = "", time = "0", subject = ""] = record.split("\x1f");
		return {
			hash,
			short,
			author,
			time: Number(time) * 1000,
			subject,
			...(unpushed ? { unpushed: unpushed.has(hash) } : {}),
		};
	});
	return {
		kind: "log",
		commits,
		more: records.length > limit,
		...(upstream.exitCode === 0 ? { upstream: upstream.stdout.trim() } : {}),
	};
}

/** One commit's message and changed files (first parent for merges, the empty tree for a root commit). */
export async function commit(host: QueryHost, commit: string, context: Context): Promise<WorkspaceResult> {
	const meta = await host.git.git(["show", "-s", "--format=%H%x1f%an%x1f%at%x1f%B", commit, "--"], 64 * 1024, context);
	if (meta.exitCode !== 0) throw new Error("Unknown commit");
	const [hash = commit, author = "", time = "0", ...message] = meta.stdout.split("\x1f");
	const run = await host.git.git(
		// Relative to the root (and only below it), as the file and diff queries read paths.
		["show", "--format=", "--name-status", "--relative", "-z", "-M", "--diff-merges=first-parent", hash, "--"],
		STATUS_BYTES,
		context,
	);
	if (run.exitCode !== 0) throw new Error(firstLine(run.stderr) ?? "Cannot read commit");
	const tokens = run.stdout.split("\0");
	if (run.truncated) tokens.pop();
	const changes: WorkspaceChange[] = [];
	for (let index = 0; index < tokens.length && changes.length < STATUS_LIMIT; ) {
		const status = tokens[index++] ?? "";
		if (!status) continue;
		if (status.startsWith("R") || status.startsWith("C")) {
			const from = tokens[index++] ?? "";
			const path = tokens[index++] ?? "";
			if (path) changes.push({ status: `${status[0]}.`, path, from });
		} else {
			const path = tokens[index++] ?? "";
			if (path) changes.push({ status: `${status[0]}.`, path });
		}
	}
	return {
		kind: "commit",
		commit: hash,
		author,
		time: Number(time) * 1000,
		message: message.join("\x1f").trimEnd(),
		changes,
		truncated: run.truncated || changes.length >= STATUS_LIMIT,
	};
}

/** A file's change in one commit. */
export async function commitDiff(
	host: QueryHost,
	commit: string,
	path: string,
	full: boolean,
	context: Context,
	lines = 3,
): Promise<WorkspaceResult> {
	const relative = workspacePath(path);
	if (!relative) throw new Error("Invalid workspace path");
	const run = await host.git.git(
		[
			"show",
			"--format=",
			"--no-color",
			"--no-ext-diff",
			"--no-textconv",
			"--no-relative",
			"--src-prefix=a/",
			"--dst-prefix=b/",
			"--diff-merges=first-parent",
			"-M",
			`--unified=${full ? 1_000_000_000 : lines}`,
			commit,
			"--",
			relative,
		],
		DIFF_BYTES,
		context,
	);
	if (run.exitCode !== 0 && !run.truncated) throw new Error(firstLine(run.stderr) ?? "Diff failed");
	return { kind: "diff", path, full, patch: run.stdout, truncated: run.truncated };
}

/** A file as of one commit, read from the repository rather than the working tree. */
export async function fileAt(
	host: QueryHost,
	commit: string,
	path: string,
	context: Context,
): Promise<WorkspaceResult> {
	const relative = workspacePath(path);
	if (!relative) throw new Error("Invalid workspace path");
	// `./`: relative to the root, not to the repository's top level.
	const object = `${commit}:./${relative}`;
	const sized = await host.git.git(["cat-file", "-s", object], 64, context);
	if (sized.exitCode !== 0) throw new Error("File not found in that commit");
	const size = Number(sized.stdout.trim());
	const run = await host.git.git(["cat-file", "blob", object], WORKSPACE_TEXT_LIMIT, context);
	if (run.exitCode !== 0 && !run.truncated) throw new Error("Cannot read file");
	// Output arrives decoded; NUL bytes survive decoding and mark binary content.
	if (run.stdout.slice(0, 8192).includes("\0")) return { kind: "file", path, size, binary: true, truncated: false };
	return { kind: "file", path, size, binary: false, text: run.stdout, truncated: run.truncated };
}

export async function diff(
	host: QueryHost,
	path: string,
	full: boolean,
	context: Context,
	lines = 3,
): Promise<WorkspaceResult> {
	const relative = workspacePath(path);
	// Deleted files have no canonical path: validate lexically and let git scope the pathspec.
	if (!relative) throw new Error("Invalid workspace path");
	const head = await host.git.git(["rev-parse", "--verify", "-q", "HEAD"], 4096, context);
	let base = head.stdout.trim();
	if (head.exitCode !== 0) {
		// Unborn branch: compare with the empty tree of this repository's hash function.
		const empty = await host.git.git(["hash-object", "-t", "tree", "--stdin"], 4096, context);
		if (empty.exitCode !== 0) throw new Error(firstLine(empty.stderr) ?? "Not a git repository");
		base = empty.stdout.trim();
	}
	const run = await host.git.git(
		[
			"diff",
			"--no-color",
			"--no-ext-diff",
			"--no-textconv",
			"--no-relative",
			"--src-prefix=a/",
			"--dst-prefix=b/",
			"--ignore-submodules=dirty",
			"-M",
			`--unified=${full ? 1_000_000_000 : lines}`,
			base,
			"--",
			relative,
		],
		DIFF_BYTES,
		context,
	);
	if (run.exitCode !== 0) throw new Error(firstLine(run.stderr) ?? "Diff failed");
	if (run.stdout || run.truncated) return { kind: "diff", path, full, patch: run.stdout, truncated: run.truncated };
	// Untracked files have no diff against HEAD: show their content as added.
	const absolute = await host.resolve(relative, context).catch(() => undefined);
	const opened = absolute ? await host.env.openBinaryReader(absolute, { noFollow: true }, context) : undefined;
	if (!opened?.ok) return { kind: "diff", path, full, patch: "", truncated: false };
	try {
		const info = await opened.value.info(context);
		const size = info.ok ? info.value.size : 0;
		const read = await opened.value.read(0, Math.min(size, UNTRACKED_BYTES), context);
		const text = read.ok ? decodeText(read.value, size > UNTRACKED_BYTES) : undefined;
		if (text === undefined)
			return {
				kind: "diff",
				path,
				full,
				patch: `diff --git a/${relative} b/${relative}\nnew file\nBinary file b/${relative}\n`,
				truncated: false,
			};
		const lines = text.endsWith("\n") ? text.slice(0, -1).split("\n") : text.split("\n");
		const patch = [
			`diff --git a/${relative} b/${relative}`,
			"new file (untracked)",
			"--- /dev/null",
			`+++ b/${relative}`,
			`@@ -0,0 +1,${lines.length} @@`,
			...lines.map((line) => `+${line}`),
		].join("\n");
		return { kind: "diff", path, full, patch: `${patch}\n`, truncated: size > UNTRACKED_BYTES };
	} finally {
		await opened.value.close(context);
	}
}
