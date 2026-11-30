/**
 * Fail-closed validation for private temporary directories used for MCP spill files.
 *
 * Verifies via `lstatSync` that the target directory is not a symlink, is a real directory owned by
 * the expected user with mode `0o700`, and has a safe parent ancestry (accepting sticky directories
 * such as `/tmp` with mode `0o1777`, while rejecting non-sticky world-writable parents or untrusted
 * symlink ancestors).
 */

import { lstatSync, mkdirSync, type Stats, statSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";

export type TempDirValidation =
	| { readonly kind: "ok"; readonly path: string }
	| { readonly kind: "rejected"; readonly reason: string };

export interface ValidatePrivateTempDirOptions {
	/** Expected POSIX owner UID. Defaults to `process.getuid?.()`. */
	readonly expectedUid?: number;
}

const STICKY_BIT = 0o1000;
const WORLD_WRITE_BIT = 0o002;
const PRIVATE_DIR_MODE = 0o700;

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function validateAncestor(ancestorPath: string, expectedUid: number | undefined): string | undefined {
	let lstats: Stats;
	try {
		lstats = lstatSync(ancestorPath);
	} catch (error) {
		return `cannot inspect ancestor "${ancestorPath}": ${errorMessage(error)}`;
	}

	let effectiveStats = lstats;
	if (lstats.isSymbolicLink()) {
		// Reject user-planted symlinks anywhere in ancestry; only allow root-owned system symlinks
		// (e.g. /var -> /private/var on macOS) whose resolved target is a safe root-owned directory.
		if (lstats.uid !== 0) {
			return `ancestor "${ancestorPath}" is an untrusted symlink`;
		}
		try {
			effectiveStats = statSync(ancestorPath);
		} catch (error) {
			return `cannot resolve system symlink ancestor "${ancestorPath}": ${errorMessage(error)}`;
		}
	}

	if (!effectiveStats.isDirectory()) {
		return `ancestor "${ancestorPath}" is not a directory`;
	}

	const ownerOk = effectiveStats.uid === 0 || (expectedUid !== undefined && effectiveStats.uid === expectedUid);
	if (!ownerOk) {
		return `ancestor "${ancestorPath}" is owned by uid ${effectiveStats.uid}`;
	}

	const mode = effectiveStats.mode;
	const worldWritable = (mode & WORLD_WRITE_BIT) !== 0;
	const sticky = (mode & STICKY_BIT) !== 0;
	if (worldWritable && !sticky) {
		return `ancestor "${ancestorPath}" is world-writable without sticky bit (mode 0o${(mode & 0o7777).toString(8)})`;
	}

	return undefined;
}

/**
 * Validate that `dirPath` is a private directory safe to write MCP spill files into.
 */
export function validatePrivateTempDir(
	dirPath: string,
	options: ValidatePrivateTempDirOptions = {},
): TempDirValidation {
	if (!dirPath || !isAbsolute(dirPath)) {
		return { kind: "rejected", reason: `temp directory "${dirPath}" must be an absolute path` };
	}

	const normalized = resolve(dirPath);
	let stats: Stats;
	try {
		stats = lstatSync(normalized);
	} catch (error) {
		return { kind: "rejected", reason: `cannot inspect temp directory "${normalized}": ${errorMessage(error)}` };
	}

	if (stats.isSymbolicLink()) {
		return { kind: "rejected", reason: `temp directory "${normalized}" must not be a symlink` };
	}
	if (!stats.isDirectory()) {
		return { kind: "rejected", reason: `temp path "${normalized}" is not a directory` };
	}

	if (process.platform !== "win32") {
		const expectedUid = options.expectedUid ?? process.getuid?.();
		if (expectedUid !== undefined && stats.uid !== expectedUid) {
			return {
				kind: "rejected",
				reason: `temp directory "${normalized}" owner uid ${stats.uid} does not match expected uid ${expectedUid}`,
			};
		}
		const perms = stats.mode & 0o777;
		if (perms !== PRIVATE_DIR_MODE) {
			return {
				kind: "rejected",
				reason: `temp directory "${normalized}" mode 0o${perms.toString(8)} must be 0o700`,
			};
		}

		let current = dirname(normalized);
		for (;;) {
			const ancestorError = validateAncestor(current, expectedUid);
			if (ancestorError) {
				return { kind: "rejected", reason: ancestorError };
			}
			const parent = dirname(current);
			if (parent === current) break;
			current = parent;
		}
	}

	return { kind: "ok", path: normalized };
}

/**
 * Create `dirPath` with mode `0o700` when missing (without altering permissions of an existing
 * directory or following a symlink) and validate it fail-closed with {@link validatePrivateTempDir}.
 */
export function ensurePrivateTempDir(dirPath: string, options: ValidatePrivateTempDirOptions = {}): TempDirValidation {
	if (!dirPath || !isAbsolute(dirPath)) {
		return { kind: "rejected", reason: `temp directory "${dirPath}" must be an absolute path` };
	}
	const normalized = resolve(dirPath);
	try {
		lstatSync(normalized);
	} catch {
		try {
			mkdirSync(normalized, { recursive: true, mode: PRIVATE_DIR_MODE });
		} catch (error) {
			return { kind: "rejected", reason: `cannot create temp directory "${normalized}": ${errorMessage(error)}` };
		}
	}
	return validatePrivateTempDir(normalized, options);
}
