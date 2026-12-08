import type { ExecutionEnv } from "@nycode/durable/env";
import type { Context } from "@p2/app/v1";
import { withCancel } from "@p2/app/v1";

const GIT_TIMEOUT = 10_000;

export function firstLine(text: string): string | undefined {
	return text.trim().split("\n")[0]?.slice(0, 300) || undefined;
}

export type Capture = { exitCode: number; stdout: string; stderr: string; truncated: boolean };

/**
 * Git without a shell, against untrusted repository configuration: no optional locks
 * (never blocks the agent's git), no network fetches, no prompts, no pager, no system
 * config, no fsmonitor, literal pathspecs and every configured clean/smudge filter
 * disabled. Stdout and stderr are captured separately; stdout beyond `limit` cancels
 * the command and is reported as truncated.
 */
export class GitRunner {
	readonly env: ExecutionEnv;
	private readonly root: (context: Context) => Promise<string>;

	constructor(env: ExecutionEnv, root: (context: Context) => Promise<string>) {
		this.env = env;
		this.root = root;
	}

	/** `overrides`: filter overrides this request already fetched. */
	async git(args: string[], limit: number, context: Context, overrides?: Promise<string[]>, cwd?: string) {
		const filters = await (overrides ?? this.filterOverrides(context));
		return this.capture(
			[
				"git",
				"--no-optional-locks",
				// check-ignore rejects the flag; it matches its arguments literally anyway.
				// grep gives each pathspec explicit magic for its file globs.
				...(args[0] === "check-ignore" || args[0] === "grep" ? [] : ["--literal-pathspecs"]),
				"-c",
				"core.fsmonitor=false",
				"-c",
				"core.quotepath=off",
				"-c",
				"core.pager=cat",
				...filters,
				...args,
			],
			limit,
			context,
			cwd,
		);
	}

	private filters: Promise<string[]> | undefined;
	/** Running watchers: while one runs, any change (or watch error) discards the cached filter overrides. */
	private watchers = 0;

	/** A watcher started: filter overrides stay cached until every watcher closed. */
	watchOpened(): void {
		this.watchers++;
	}

	/** A watcher closed or failed: its filter overrides no longer apply. */
	watchClosed(): void {
		this.watchers--;
		this.filters = undefined;
	}

	/** Any change may be configuration: .git/config, or a file it includes from the working tree. */
	invalidateFilters(): void {
		this.filters = undefined;
	}

	filterOverrides(context: Context): Promise<string[]> {
		// Clean/process filters run on stat-dirty files during status and diff. Override every configured driver so
		// repository config cannot run programs from the panel. Kept between requests only while a watcher would report
		// a configuration change; otherwise only requests in flight together share them.
		if (this.filters) return this.filters;
		const pending = this.capture(
			["git", "config", "--name-only", "--get-regexp", "^filter\\."],
			64 * 1024,
			context,
		).then((run) => {
			const drivers = new Set(
				run.stdout
					.split("\n")
					.map((line) => /^filter\.(.+)\.[^.]+$/.exec(line.trim())?.[1])
					.filter((name) => name !== undefined),
			);
			return [...drivers].flatMap((name) => [
				"-c",
				`filter.${name}.clean=`,
				"-c",
				`filter.${name}.smudge=`,
				"-c",
				`filter.${name}.process=`,
				"-c",
				`filter.${name}.required=false`,
			]);
		});
		this.filters = pending;
		void pending.then(
			() => {
				if (!this.watchers && this.filters === pending) this.filters = undefined;
			},
			() => {
				if (this.filters === pending) this.filters = undefined;
			},
		);
		return pending;
	}

	async capture(argv: string[], limit: number, context: Context, cwd?: string): Promise<Capture> {
		const run = withCancel(context);
		let stdout = "";
		let stderr = "";
		let truncated = false;
		const result = await this.env.exec(
			argv,
			{
				cwd: cwd ?? (await this.root(context)),
				timeout: GIT_TIMEOUT,
				env: {
					GIT_OPTIONAL_LOCKS: "0",
					GIT_NO_LAZY_FETCH: "1",
					GIT_TERMINAL_PROMPT: "0",
					GIT_CONFIG_NOSYSTEM: "1",
					GIT_PAGER: "cat",
					LC_ALL: "C",
				},
				onOutput: (text, _context, info) => {
					if (info.stream === "stderr") {
						if (stderr.length < 16 * 1024) stderr += text;
						return;
					}
					if (truncated) return;
					stdout += text;
					if (stdout.length > limit) {
						stdout = stdout.slice(0, limit);
						truncated = true;
						run.cancel(new Error("Output limit reached"));
					}
				},
			},
			run.context,
		);
		if (result.ok) return { exitCode: result.value.exitCode, stdout, stderr, truncated };
		if (truncated) return { exitCode: 0, stdout, stderr, truncated };
		if (result.error.code === "timeout") throw new Error("Git timed out");
		if (result.error.code === "spawn_error") throw new Error("Git is not installed in this environment");
		throw new Error(result.error.message);
	}
}
