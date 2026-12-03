import * as fs from "node:fs";
import { replaceControlCharacters, stripTerminalSequences } from "@nycode/tui";
import { APP_NAME } from "../../../../config.ts";
import type { SessionManager } from "../../../../core/session/session-manager.ts";
import { quoteIfNeeded } from "./shell-word.ts";

function formatResumeArg(value: string): string {
	return quoteIfNeeded(replaceControlCharacters(stripTerminalSequences(value)));
}

export function formatResumeCommand(sessionManager: SessionManager): string | undefined {
	if (!process.stdout.isTTY) return undefined;
	if (!sessionManager.isPersisted()) return undefined;

	const sessionFile = sessionManager.getSessionFile();
	if (!sessionFile || !fs.existsSync(sessionFile)) return undefined;

	const args = [APP_NAME];
	if (!sessionManager.usesDefaultSessionDir()) {
		args.push("--session-dir", formatResumeArg(sessionManager.getSessionDir()));
	}
	args.push("--session", formatResumeArg(sessionManager.getSessionId()));
	return args.join(" ");
}
