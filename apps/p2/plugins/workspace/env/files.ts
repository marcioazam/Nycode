import type { Context } from "@p2/app/v1";
import type { Confined } from "./confined.ts";
import type { GitRunner } from "./git.ts";
import { decodeText } from "./git-queries.ts";
import {
	WORKSPACE_READ_CHUNK,
	WORKSPACE_TEXT_LIMIT,
	type WorkspaceBytes,
	type WorkspaceEntry,
	type WorkspaceResult,
	type WorkspaceUpload,
	workspacePath,
} from "./protocol.ts";

const LIST_LIMIT = 2000;
const STATUS_BYTES = 1024 * 1024;

/** Directory listings, file reads and uploads below a confined root. */
export class WorkspaceFiles {
	private readonly confined: Confined;
	private readonly git: GitRunner;

	constructor(confined: Confined, git: GitRunner) {
		this.confined = confined;
		this.git = git;
	}

	async list(path: string, context: Context): Promise<WorkspaceResult> {
		// Git's filter overrides are needed for check-ignore below: fetch them while the folder is read.
		const filters = this.git.filterOverrides(context);
		filters.catch(() => {});
		const { absolute, opened } = await this.confined.openConfined(
			path,
			(directory) => this.confined.env.openDirReader(directory, context),
			context,
		);
		if (!opened.ok)
			throw new Error(opened.error.code === "not_directory" ? "Not a directory" : "Cannot list directory");
		const entries: WorkspaceEntry[] = [];
		let truncated = false;
		try {
			for (;;) {
				const page = await opened.value.next(Math.min(500, LIST_LIMIT + 1 - entries.length), context);
				if (!page.ok) throw new Error("Cannot list directory");
				for (const entry of page.value.entries) {
					if (!path && entry.name === ".git") continue;
					entries.push({ name: entry.name, kind: entry.kind, size: entry.size, mtimeMs: entry.mtimeMs });
				}
				if (entries.length > LIST_LIMIT) {
					truncated = true;
					entries.length = LIST_LIMIT;
					break;
				}
				if (page.value.done) break;
			}
		} finally {
			// Nothing waits for the close: it costs a remote environment a round trip.
			void opened.value.close(context);
		}
		entries.sort(
			(a, b) => Number(b.kind === "directory") - Number(a.kind === "directory") || a.name.localeCompare(b.name),
		);
		// Ignored entries, by .gitignore; tracked files and non-repositories report none. Run from this directory, in
		// batches of at most 24,000 characters (Windows limits a command line to 32,767) started together: one round
		// trip for any directory. Names containing newlines remain unannotated because output is line-based.
		const batches: string[][] = [];
		let length = 0;
		for (const entry of entries) {
			if (entry.name.includes("\n")) continue;
			const last = batches.at(-1);
			if (!last || length + entry.name.length + 3 > 24_000) {
				batches.push([entry.name]);
				length = entry.name.length + 3;
			} else {
				last.push(entry.name);
				length += entry.name.length + 3;
			}
		}
		const runs = await Promise.all(
			batches.map((names) =>
				this.git
					.git(["check-ignore", "--", ...names], STATUS_BYTES, context, filters, absolute)
					.catch(() => undefined),
			),
		);
		const ignored = new Set(
			runs.flatMap((run) => (run && run.exitCode <= 1 ? run.stdout.split("\n").filter(Boolean) : [])),
		);
		for (const entry of entries) if (ignored.has(entry.name)) entry.ignored = true;
		return { kind: "list", path, entries, truncated };
	}

	async file(path: string, context: Context): Promise<WorkspaceResult> {
		const { opened } = await this.confined.openConfined(
			path,
			(absolute) => this.confined.env.openBinaryReader(absolute, { noFollow: true }, context),
			context,
		);
		if (!opened.ok) throw new Error(opened.error.code === "is_directory" ? "Is a directory" : "Not a regular file");
		try {
			// Size and content together: the read stops at the limit or the end of the file either way.
			const [info, read] = await Promise.all([
				opened.value.info(context),
				opened.value.read(0, WORKSPACE_TEXT_LIMIT, context),
			]);
			if (!info.ok || !read.ok) throw new Error("Cannot read file");
			const size = info.value.size;
			const truncated = size > WORKSPACE_TEXT_LIMIT;
			const text = decodeText(read.value, truncated);
			return text === undefined
				? { kind: "file", path, size, binary: true, truncated }
				: { kind: "file", path, size, binary: false, text, truncated };
		} finally {
			void opened.value.close(context);
		}
	}

	/** Up to one chunk of bytes. `end` is inclusive; `suffix` reads the last bytes. */
	async read(
		path: string,
		range: { start?: number; end?: number; suffix?: number },
		context: Context,
	): Promise<WorkspaceBytes> {
		const { opened } = await this.confined.openConfined(
			path,
			(absolute) => this.confined.env.openBinaryReader(absolute, { noFollow: true }, context),
			context,
		);
		if (!opened.ok) throw new Error("Not a regular file");
		try {
			// A range from a known start is read together with the size; a suffix needs the size first.
			const known = range.suffix === undefined ? (range.start ?? 0) : undefined;
			const ahead =
				known === undefined
					? undefined
					: opened.value.read(
							known,
							Math.min(
								range.end === undefined ? Number.MAX_SAFE_INTEGER : range.end - known + 1,
								WORKSPACE_READ_CHUNK,
							),
							context,
						);
			ahead?.catch(() => {});
			const info = await opened.value.info(context);
			if (!info.ok) throw new Error("Cannot read file");
			const size = info.value.size;
			const start = range.suffix !== undefined ? Math.max(0, size - range.suffix) : (range.start ?? 0);
			const end = Math.min(range.end ?? size - 1, size - 1, start + WORKSPACE_READ_CHUNK - 1);
			if (start >= size || end < start) return { size, start, data: "" };
			const read = ahead ? await ahead : await opened.value.read(start, end - start + 1, context);
			if (!read.ok) throw new Error("Cannot read file");
			// The file may have grown since its size was read: serve the announced range only.
			return { size, start, data: Buffer.from(read.value.subarray(0, end - start + 1)).toString("base64") };
		} finally {
			void opened.value.close(context);
		}
	}

	/**
	 * One chunk of an upload into a folder: chunks append to a hidden temporary file
	 * in that folder, renamed into place by the final one. Existing files are never
	 * overwritten.
	 */
	async write(upload: WorkspaceUpload, context: Context): Promise<void> {
		if (!/^[0-9a-f-]{36}$/.test(upload.token)) throw new Error("Invalid upload");
		const name = upload.name;
		if (!name || name.includes("/") || workspacePath(name) === undefined || name.startsWith(".nycode-upload-"))
			throw new Error("Invalid file name");
		const directory = await this.confined.resolve(upload.path, context);
		const prefix = directory === "/" ? "" : directory;
		const target = `${prefix}/${name}`;
		const temp = `${prefix}/.nycode-upload-${upload.token}`;
		if (upload.abort) {
			await this.confined.env.remove(temp, { force: true }, context);
			return;
		}
		const free = async () => {
			const exists = await this.confined.env.exists(target, context);
			if (!exists.ok) throw new Error("Cannot write here");
			if (exists.value) throw new Error(`${name} already exists`);
		};
		const bytes = Buffer.from(upload.data, "base64");
		if (upload.offset === 0) await free();
		const written =
			upload.offset === 0
				? await this.confined.env.writeFile(temp, bytes, context)
				: await this.confined.env.appendFile(temp, bytes, context);
		if (!written.ok) throw new Error("Cannot write here");
		if (!upload.final) return;
		try {
			await free();
			const renamed = await this.confined.env.renameFile(temp, target, context);
			if (!renamed.ok) throw new Error("Cannot write here");
		} catch (error) {
			await this.confined.env.remove(temp, { force: true }, context);
			throw error;
		}
	}
}
