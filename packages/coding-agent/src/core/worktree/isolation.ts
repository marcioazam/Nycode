import * as fs from "node:fs";
import * as path from "node:path";
import { shellWords, splitSegments } from "../../extensions/_shared/shell/shell-split.ts";

export type WorktreeIsolationVerdict = { kind: "allow" } | { kind: "deny"; reason: string };

function canonical(target: string): string {
	const resolved = path.resolve(target);
	try {
		return fs.realpathSync(resolved);
	} catch {
		return resolved;
	}
}

function isInsideWorktree(candidate: string, baseCwd: string, worktreeReal: string): boolean {
	const abs = path.isAbsolute(candidate) ? candidate : path.resolve(baseCwd, candidate);
	const real = canonical(abs);
	return real === worktreeReal || real.startsWith(worktreeReal + path.sep);
}

function extractOptionValue(words: readonly string[], index: number, flag: string): { value?: string; next: number } {
	const token = words[index];
	if (token === flag) {
		return { value: words[index + 1], next: index + 1 };
	}
	if (token.startsWith(`${flag}=`)) {
		return { value: token.slice(flag.length + 1), next: index };
	}
	return { next: index };
}

/**
 * Enforces worktree confinement for shell commands running inside an active worktree session:
 * 1. Rejects `GIT_DIR=...` and `GIT_WORK_TREE=...` env overrides pointing outside `worktreeDir`.
 * 2. Rejects `git -C <path>`, `git --git-dir[=]<path>`, and `git --work-tree[=]<path>` escaping `worktreeDir`.
 * 3. Rejects `cd <dir>` navigating outside `worktreeDir`.
 * 4. Rejects direct path references targeting an external `.git` directory outside `worktreeDir`.
 */
export function checkWorktreeIsolation(command: string, worktreeDir: string, cwd?: string): WorktreeIsolationVerdict {
	const trimmed = command.trim();
	if (!trimmed) return { kind: "allow" };

	const worktreeReal = canonical(worktreeDir);
	let effectiveCwd = canonical(cwd ?? worktreeDir);

	for (const segment of splitSegments(trimmed)) {
		const words = shellWords(segment);
		if (words.length === 0) continue;

		// Check leading environment variable assignments (e.g. GIT_DIR=/repo/.git git status)
		let cmdIndex = 0;
		while (cmdIndex < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[cmdIndex])) {
			const assignment = words[cmdIndex];
			const eq = assignment.indexOf("=");
			const key = assignment.slice(0, eq);
			const value = assignment.slice(eq + 1);
			if (
				(key === "GIT_DIR" || key === "GIT_WORK_TREE") &&
				value &&
				!isInsideWorktree(value, effectiveCwd, worktreeReal)
			) {
				return {
					kind: "deny",
					reason: `Worktree isolation: ${key}="${value}" escapes active worktree ${worktreeDir}`,
				};
			}
			cmdIndex++;
		}

		const head = words[cmdIndex];
		if (!head) continue;

		if (head === "cd") {
			const target = words[cmdIndex + 1];
			if (target && target !== "-") {
				if (!isInsideWorktree(target, effectiveCwd, worktreeReal)) {
					return {
						kind: "deny",
						reason: `Worktree isolation: cd target "${target}" escapes active worktree ${worktreeDir}`,
					};
				}
				effectiveCwd = canonical(path.resolve(effectiveCwd, target));
			}
			continue;
		}

		const baseHead = path.basename(head);
		if (baseHead === "git") {
			for (let i = cmdIndex + 1; i < words.length; i++) {
				const token = words[i];
				if (token === "--") break;
				for (const flag of ["-C", "--git-dir", "--work-tree"]) {
					if (token === flag || token.startsWith(`${flag}=`)) {
						const { value, next } = extractOptionValue(words, i, flag);
						i = next;
						if (!value || !isInsideWorktree(value, effectiveCwd, worktreeReal)) {
							return {
								kind: "deny",
								reason: `Worktree isolation: git ${flag} "${value ?? ""}" escapes active worktree ${worktreeDir}`,
							};
						}
					}
				}
			}
		}

		for (let i = cmdIndex + 1; i < words.length; i++) {
			const arg = words[i];
			if (arg.startsWith("-")) continue;
			if ((arg === ".git" || arg.endsWith("/.git") || arg.includes("/.git/")) && arg.includes("..")) {
				if (!isInsideWorktree(arg, effectiveCwd, worktreeReal)) {
					return {
						kind: "deny",
						reason: `Worktree isolation: path "${arg}" targets external .git outside ${worktreeDir}`,
					};
				}
			}
		}
	}

	return { kind: "allow" };
}
