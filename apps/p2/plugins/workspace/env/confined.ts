import type { ExecutionEnv, FileError, Result } from "@nycode/durable/env";
import type { Context } from "@p2/app/v1";
import { workspacePath } from "./protocol.ts";

/**
 * Canonical confinement of paths inside one execution environment's working directory. Every
 * file operation and git command goes through the environment, never this process's
 * filesystem, so a remote environment works unchanged. Canonical confinement filters
 * accidental escapes (symlinked directories); it is not a security boundary against
 * a hostile environment, which owners and read/write guests can already command.
 */
export class Confined {
	readonly env: ExecutionEnv;
	private root?: string;

	constructor(env: ExecutionEnv) {
		this.env = env;
	}

	async canonicalRoot(context: Context): Promise<string> {
		if (this.root) return this.root;
		const result = await this.env.canonicalPath(this.env.cwd, context);
		if (!result.ok) throw new Error(`Working directory unavailable: ${result.error.code}`);
		this.root = result.value.replace(/\/+$/, "") || "/";
		return this.root;
	}

	/** Absolute environment path of a validated relative path, confined to the root. */
	async resolve(path: string, context: Context): Promise<string> {
		const absolute = await this.absolute(path, context);
		await this.confine(absolute, context);
		return absolute;
	}

	/** The absolute environment path of a validated relative path, not yet checked to stay inside the root. */
	async absolute(path: string, context: Context): Promise<string> {
		const relative = workspacePath(path);
		if (relative === undefined) throw new Error("Invalid workspace path");
		const root = await this.canonicalRoot(context);
		return relative ? `${root === "/" ? "" : root}/${relative}` : root;
	}

	/**
	 * Open `path` while checking that it stays inside the root, in parallel: a remote environment pays one round trip for
	 * both. Nothing opened is used before the check passed; an opened handle of a refused path is closed.
	 */
	async openConfined<T extends { close(context: Context): Promise<void> }>(
		path: string,
		open: (absolute: string) => Promise<Result<T, FileError>>,
		context: Context,
	): Promise<{ absolute: string; opened: Result<T, FileError> }> {
		const absolute = await this.absolute(path, context);
		const [confined, opened] = await Promise.allSettled([this.confine(absolute, context), open(absolute)]);
		if (confined.status === "rejected") {
			if (opened.status === "fulfilled" && opened.value.ok) void opened.value.value.close(context);
			throw confined.reason;
		}
		if (opened.status === "rejected") throw opened.reason;
		return { absolute, opened: opened.value };
	}

	async confine(absolute: string, context: Context): Promise<void> {
		const root = await this.canonicalRoot(context);
		const canonical = await this.env.canonicalPath(absolute, context);
		if (!canonical.ok) throw new Error(canonical.error.code === "not_found" ? "File not found" : "Cannot open path");
		const inside = (base: string, value: string) =>
			value === base || value.startsWith(base === "/" ? "/" : `${base}/`);
		if (!inside(root, canonical.value)) throw new Error("Path leaves the working directory");
	}
}
