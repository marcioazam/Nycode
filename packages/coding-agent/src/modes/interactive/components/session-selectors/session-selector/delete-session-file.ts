import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { unlink } from "node:fs/promises";

// The TUI waits on this call: a `trash` that hangs (a prompt, a stuck desktop service) must not freeze it.
const TRASH_TIMEOUT_MS = 10_000;

interface TrashResult {
	error?: Error;
	stderr?: string;
}

function runTrash(args: string[]): Promise<TrashResult> {
	return new Promise((resolve) => {
		execFile(
			"trash",
			args,
			{ encoding: "utf-8", timeout: TRASH_TIMEOUT_MS, killSignal: "SIGKILL" },
			(error, _stdout, stderr) => {
				resolve({ ...(error ? { error } : {}), stderr });
			},
		);
	});
}

/**
 * Delete a session file, trying the `trash` CLI first, then falling back to unlink
 */
export async function deleteSessionFile(
	sessionPath: string,
): Promise<{ ok: boolean; method: "trash" | "unlink"; error?: string }> {
	// Try `trash` first (if installed), without blocking the TUI's event loop while it runs.
	const trashArgs = sessionPath.startsWith("-") ? ["--", sessionPath] : [sessionPath];
	const trashResult = await runTrash(trashArgs);

	const getTrashErrorHint = (): string | null => {
		const parts: string[] = [];
		if (trashResult.error) {
			parts.push(trashResult.error.message);
		}
		const stderr = trashResult.stderr?.trim();
		if (stderr) {
			parts.push(stderr.split("\n")[0] ?? stderr);
		}
		if (parts.length === 0) return null;
		return `trash: ${parts.join(" · ").slice(0, 200)}`;
	};

	// If trash reports success, or the file is gone afterwards, treat it as successful
	if (!trashResult.error || !existsSync(sessionPath)) {
		return { ok: true, method: "trash" };
	}

	// Fallback to permanent deletion
	try {
		await unlink(sessionPath);
		return { ok: true, method: "unlink" };
	} catch (err) {
		const unlinkError = err instanceof Error ? err.message : String(err);
		const trashErrorHint = getTrashErrorHint();
		const error = trashErrorHint ? `${unlinkError} (${trashErrorHint})` : unlinkError;
		return { ok: false, method: "unlink", error };
	}
}
