/**
 * Two deterministic guards against wasted turns (audit finding 14), each opt-in until eval. The third
 * guard of the finding, repeated identical calls, is the agent loop's loop warning
 * (`NYCODE_DISABLE_LOOP_WARNING`, on by default):
 * - `NYCODE_STREAM_EDIT_GUARD=1`: an `edit` whose oldText is already absent from the file is
 *   aborted while its newText streams, then the turn restarts with the reason (2 per user turn).
 * - `NYCODE_GENERATED_GUARD=1`: the first `edit`/`write` of a file with a generated-file banner
 *   is refused; repeating the same call proceeds.
 */

import { resolve } from "node:path";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { registerContentGuards } from "./content-guards.ts";
import { generatedFileReason, isGeneratedFile } from "./generated-guard.ts";
import { findImpossibleOldText, MAX_STREAM_EDIT_ABORTS, streamEditRedirect } from "./stream-edit-guard.ts";
import { registerSurfaceGuard } from "./surface-guard.ts";

export default function toolGuardsExtension(
	nycode: ExtensionAPI,
	env: Record<string, string | undefined> = process.env,
): void {
	registerContentGuards(nycode);
	registerSurfaceGuard(nycode);
	const streamEditEnabled = env.NYCODE_STREAM_EDIT_GUARD === "1";
	const generatedEnabled = env.NYCODE_GENERATED_GUARD === "1";
	if (!streamEditEnabled && !generatedEnabled) return;

	const warnedGenerated = new Set<string>();
	let streamAborts = 0;
	let checking = false;
	const checkedOldTexts = new Set<string>();
	let pendingRedirect: string | undefined;

	nycode.on("input", () => {
		streamAborts = 0;
		return undefined;
	});

	if (generatedEnabled) {
		nycode.on("tool_call", async (event, ctx) => {
			if (event.toolName !== "edit" && event.toolName !== "write") return undefined;
			const path = String((event.input as { path?: unknown }).path ?? "");
			if (!path) return undefined;
			const absolute = resolve(ctx.cwd, path);
			if (warnedGenerated.has(absolute) || !(await isGeneratedFile(absolute))) return undefined;
			warnedGenerated.add(absolute);
			return { block: true, reason: generatedFileReason(path) };
		});
	}

	if (streamEditEnabled) {
		nycode.on("message_update", async (event, ctx) => {
			const update = event.assistantMessageEvent;
			if (update.type !== "toolcall_delta" || streamAborts >= MAX_STREAM_EDIT_ABORTS || checking) return;
			const block = update.partial.content[update.contentIndex];
			if (block?.type !== "toolCall" || block.name !== "edit") return;
			// Deltas arrive per token: read the file only when another oldText has just completed.
			const edits = (block.arguments as { edits?: unknown }).edits;
			const completed = Array.isArray(edits)
				? edits.filter((edit) => (edit as { newText?: unknown })?.newText !== undefined).length
				: 0;
			const fingerprint = `${block.id}:${completed}`;
			if (completed === 0 || checkedOldTexts.has(fingerprint)) return;
			checkedOldTexts.add(fingerprint);
			checking = true;
			try {
				const missing = await findImpossibleOldText(ctx.cwd, block.arguments);
				if (missing === undefined || pendingRedirect) return;
				streamAborts++;
				pendingRedirect = streamEditRedirect(String((block.arguments as { path?: unknown }).path), missing);
				ctx.abort();
			} finally {
				checking = false;
			}
		});

		nycode.on("agent_end", () => {
			checkedOldTexts.clear();
		});

		// Restart only once the run has settled: after the guard's own abort the run never drains a message queued at
		// agent_end, so it waited as a steer until the next user prompt.
		nycode.on("agent_settled", () => {
			if (!pendingRedirect) return;
			const content = pendingRedirect;
			pendingRedirect = undefined;
			nycode.sendMessage({ customType: "stream-edit-guard", content, display: true }, { triggerTurn: true });
		});
	}
}
