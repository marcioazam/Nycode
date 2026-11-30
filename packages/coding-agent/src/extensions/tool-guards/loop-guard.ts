// Detects the same tool call returning the same result several times in a row (audit finding 14).

import { createHash } from "node:crypto";

/** Identical consecutive calls (same tool, arguments and result) that trigger the redirect. */
export const LOOP_THRESHOLD = 3;

type LoopState = { key: string; count: number };

/** Counts identical consecutive (tool, arguments, result) triples; one instance per session. */
export class ToolCallLoopGuard {
	private state: LoopState | undefined;

	/** Record a finished call; returns the redirect text when it is the threshold-th identical one. */
	record(toolName: string, input: unknown, resultText: string): string | undefined {
		if (isPolling(toolName, input)) {
			this.state = undefined;
			return undefined;
		}
		const args = stableStringify(input);
		const key = `${toolName}\0${hash(args)}\0${hash(resultText)}`;
		this.state = this.state?.key === key ? { key, count: this.state.count + 1 } : { key, count: 1 };
		if (this.state.count < LOOP_THRESHOLD) return undefined;
		return formatRedirect(toolName, this.state.count, args, resultText);
	}

	/** Forget the streak (a new user turn starts clean). */
	reset(): void {
		this.state = undefined;
	}
}

function formatRedirect(toolName: string, count: number, args: string, resultText: string): string {
	return [
		`<system-interrupt reason="tool_call_loop_detected">`,
		`You called \`${toolName}\` ${count} consecutive times with identical arguments and got the same result:`,
		`\`${clip(args, 200)}\``,
		`Last result (truncated): \`${clip(resultText, 200)}\``,
		"Do not call it with those arguments again this turn. Use different arguments, choose another tool, or summarize your findings and stop if the task is complete.",
		"</system-interrupt>",
	].join("\n");
}

// Status checks legitimately repeat until something changes; never redirect them.
const POLLING_BASH = /\bkill\s+-0\b|\bsleep\b|\b(status|ps|jobs|tail)\b/;

function isPolling(toolName: string, input: unknown): boolean {
	const fields = (input ?? {}) as Record<string, unknown>;
	if (toolName === "run" || toolName === "monitor" || toolName === "todo") return true;
	if (toolName === "subagent") return fields.status === true || fields.send !== undefined;
	if (toolName === "bash") return POLLING_BASH.test(String(fields.command ?? ""));
	return false;
}

function stableStringify(value: unknown): string {
	return JSON.stringify(value, (_key, v: unknown) =>
		v && typeof v === "object" && !Array.isArray(v)
			? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
			: v,
	);
}

function hash(text: string): string {
	return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

function clip(text: string, max: number): string {
	const flat = text.replace(/\s+/g, " ").trim();
	return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}
