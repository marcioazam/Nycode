import * as path from "node:path";
import { Type } from "typebox";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { checkWorktreeIsolation } from "../../core/worktree/isolation.ts";
import {
	createWorktree,
	type ManagedWorktree,
	removeWorktree,
	type WorktreeSettings,
} from "../../core/worktree/manager.ts";
import { resolveNearestRealPath } from "../../fs/safe-file-io.ts";
import { repoRoot } from "../_shared/project/project-root.ts";

interface ActiveWorktreeState {
	worktree: ManagedWorktree;
	previousCwd: string;
}

function readWorktreeSettings(nycode: ExtensionAPI): WorktreeSettings {
	const raw = (nycode.getSettings() as { worktree?: unknown } | undefined)?.worktree;
	if (!raw || typeof raw !== "object") return {};
	const rec = raw as Record<string, unknown>;
	const sparsePaths = Array.isArray(rec.sparsePaths)
		? rec.sparsePaths.filter((x): x is string => typeof x === "string")
		: undefined;
	const symlinkDirectories = Array.isArray(rec.symlinkDirectories)
		? rec.symlinkDirectories.filter((x): x is string => typeof x === "string")
		: undefined;
	const bgIsolation = rec.bgIsolation === "worktree" || rec.bgIsolation === "shared" ? rec.bgIsolation : undefined;
	return {
		...(typeof rec.baseRef === "string" ? { baseRef: rec.baseRef } : {}),
		...(sparsePaths !== undefined ? { sparsePaths } : {}),
		...(symlinkDirectories !== undefined ? { symlinkDirectories } : {}),
		...(bgIsolation !== undefined ? { bgIsolation } : {}),
	};
}

function isInsideManagedWorktreesDir(targetPath: string, root: string): boolean {
	// Through the nearest existing ancestor: a symlink under .nycode/worktrees can lead a path that does not exist yet
	// outside it.
	const canonicalRoot = resolveNearestRealPath(path.resolve(root, ".nycode", "worktrees"));
	const canonicalTarget = resolveNearestRealPath(targetPath);
	return canonicalTarget.startsWith(canonicalRoot + path.sep);
}

/**
 * Worktree tools extension (`enter_worktree`, `exit_worktree`).
 * Registered with `exposure: "deferred"` so default sessions pay 0 prefix tokens.
 * Disabled via `NYCODE_DISABLE_WORKTREE_TOOLS=1`.
 */
export default function worktreeToolsExtension(nycode: ExtensionAPI): void {
	if (process.env.NYCODE_DISABLE_WORKTREE_TOOLS === "1") return;

	let active: ActiveWorktreeState | undefined;

	const updateStatus = (ctx: ExtensionContext): void => {
		if (!ctx.hasUI) return;
		if (active) {
			ctx.ui.setStatus(
				"worktree",
				ctx.ui.theme.fg("accent", `wt:${active.worktree.branch || path.basename(active.worktree.dir)}`),
			);
		} else {
			ctx.ui.setStatus("worktree", undefined);
		}
	};

	nycode.registerTool({
		name: "enter_worktree",
		label: "Enter worktree",
		description:
			"Create and enter an isolated git worktree for the current session. Refuses paths outside .nycode/worktrees/ without explicit user confirmation.",
		exposure: "deferred",
		parameters: Type.Object({
			name: Type.Optional(Type.String({ description: "Short name for the worktree and branch." })),
			path: Type.Optional(Type.String({ description: "Optional destination directory path." })),
			baseRef: Type.Optional(Type.String({ description: "Optional git ref/branch to branch from." })),
		}),
		async execute(_id, params, _signal, _onUpdate, ctx) {
			if (active) {
				return {
					content: [
						{
							type: "text",
							text: `Already inside worktree ${active.worktree.dir} (branch ${active.worktree.branch}). Call exit_worktree first.`,
						},
					],
					details: { worktree: active.worktree },
				};
			}

			const cwd = ctx.cwd || process.cwd();
			const root = repoRoot(cwd);
			if (!root) {
				return {
					content: [{ type: "text", text: `Cannot create worktree: ${cwd} is not inside a git repository.` }],
					details: { error: "not_a_git_repo" },
				};
			}

			if (params.path) {
				const targetAbs = path.resolve(cwd, params.path);
				if (!isInsideManagedWorktreesDir(targetAbs, root)) {
					if (!ctx.hasUI) {
						return {
							content: [
								{
									type: "text",
									text: `Refused creating worktree at "${targetAbs}" outside ${path.join(root, ".nycode", "worktrees")} without interactive confirmation.`,
								},
							],
							details: { error: "outside_managed_dir" },
						};
					}
					const ok = await ctx.ui.confirm(
						"Create worktree outside managed directory?",
						`Path "${targetAbs}" is outside ${path.join(root, ".nycode", "worktrees")}. Continue?`,
					);
					if (!ok) {
						return {
							content: [{ type: "text", text: "User declined creating worktree outside managed directory." }],
							details: { declined: true },
						};
					}
				}
			}

			const settings = readWorktreeSettings(nycode);
			const baseRef = params.baseRef ?? settings.baseRef;
			const result = await createWorktree({
				repoCwd: cwd,
				...(params.name !== undefined ? { name: params.name } : {}),
				...(params.path !== undefined ? { dir: params.path } : {}),
				...(baseRef !== undefined ? { baseRef } : {}),
				...(settings.sparsePaths !== undefined ? { sparsePaths: settings.sparsePaths } : {}),
				...(settings.symlinkDirectories !== undefined ? { symlinkDirectories: settings.symlinkDirectories } : {}),
				projectTrusted: ctx.isProjectTrusted(),
			});
			if (result.kind === "error") {
				return {
					content: [{ type: "text", text: `Failed to create worktree: ${result.error}` }],
					details: { error: result.error },
				};
			}

			active = { worktree: result.worktree, previousCwd: cwd };
			nycode.events.emit("nycode:cwd_changed", { oldCwd: cwd, newCwd: result.worktree.dir });
			updateStatus(ctx);

			const includesNote = result.worktree.copiedIncludes?.length
				? ` Copied .worktreeinclude files: ${result.worktree.copiedIncludes.join(", ")}.`
				: "";
			return {
				content: [
					{
						type: "text",
						text: `Entered worktree at ${result.worktree.dir} (branch ${result.worktree.branch || "custom"}).${includesNote}`,
					},
				],
				details: { worktree: result.worktree },
			};
		},
	});

	nycode.registerTool({
		name: "exit_worktree",
		label: "Exit worktree",
		description:
			'Leave the active git worktree, choosing action "keep" or "remove". Refuses removing a dirty worktree or one with new commits unless force: true is explicitly passed.',
		exposure: "deferred",
		parameters: Type.Object({
			action: Type.Union([Type.Literal("keep"), Type.Literal("remove")], {
				description: '"keep" leaves the worktree on disk; "remove" deletes it when clean (or when force: true).',
			}),
			force: Type.Optional(
				Type.Boolean({ description: "Force removal even when uncommitted changes or new commits exist." }),
			),
		}),
		async execute(_id, params, _signal, _onUpdate, ctx) {
			if (!active) {
				return {
					content: [{ type: "text", text: "No active worktree to exit." }],
					details: { exited: false },
				};
			}

			const current = active;
			if (params.action === "keep") {
				active = undefined;
				nycode.events.emit("nycode:cwd_changed", { oldCwd: current.worktree.dir, newCwd: current.previousCwd });
				updateStatus(ctx);
				return {
					content: [
						{
							type: "text",
							text: `Exited worktree and kept ${current.worktree.dir} (branch ${current.worktree.branch}).`,
						},
					],
					details: { exited: true, action: "keep", worktree: current.worktree },
				};
			}

			const force = params.force === true;
			const removed = await removeWorktree({
				repoCwd: current.worktree.repoRoot,
				worktree: current.worktree,
				force,
				deleteBranch: true,
			});
			if (removed.kind === "dirty") {
				const reasons: string[] = [];
				if (removed.status) reasons.push(`uncommitted changes:\n${removed.status}`);
				if (removed.hasNewCommits) reasons.push("new commits past base SHA");
				return {
					content: [
						{
							type: "text",
							text: `Refused removing dirty worktree ${current.worktree.dir} (${reasons.join("; ")}). Pass force: true to discard changes, or action: "keep" to preserve the worktree.`,
						},
					],
					details: { exited: false, dirty: true, status: removed.status, hasNewCommits: removed.hasNewCommits },
				};
			}
			if (removed.kind === "error") {
				return {
					content: [{ type: "text", text: `Failed to remove worktree: ${removed.error}` }],
					details: { exited: false, error: removed.error },
				};
			}

			active = undefined;
			nycode.events.emit("nycode:cwd_changed", { oldCwd: current.worktree.dir, newCwd: current.previousCwd });
			updateStatus(ctx);
			return {
				content: [{ type: "text", text: `Exited and removed worktree ${current.worktree.dir}.` }],
				details: { exited: true, action: "remove", worktree: current.worktree },
			};
		},
	});

	nycode.on("tool_call", (event, ctx) => {
		if (!active || event.toolName !== "bash") return;
		const cmd = typeof event.input.command === "string" ? event.input.command : "";
		const verdict = checkWorktreeIsolation(cmd, active.worktree.dir, ctx.cwd || active.worktree.dir);
		if (verdict.kind === "deny") {
			return { block: true, reason: verdict.reason };
		}
	});

	nycode.on("session_shutdown", () => {
		active = undefined;
	});
}
