/**
 * Three deterministic guards against wasted turns (audit finding 14), each opt-in until eval:
 * - `NYCODE_LOOP_GUARD=1`: the third identical consecutive call (same tool, arguments and result)
 *   gets a redirect appended to its result. Polling tools and status checks are exempt.
 * - `NYCODE_STREAM_EDIT_GUARD=1`: an `edit` whose oldText is already absent from the file is
 *   aborted while its newText streams, then the turn restarts with the reason (2 per user turn).
 * - `NYCODE_GENERATED_GUARD=1`: the first `edit`/`write` of a file with a generated-file banner
 *   is refused; repeating the same call proceeds.
 */

import { resolve } from "node:path";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { generatedFileReason, isGeneratedFile } from "./generated-guard.ts";
import { ToolCallLoopGuard } from "./loop-guard.ts";
import { findImpossibleOldText, MAX_STREAM_EDIT_ABORTS, streamEditRedirect } from "./stream-edit-guard.ts";

export default function toolGuardsExtension(
	nycode: ExtensionAPI,
	env: Record<string, string | undefined> = process.env,
): void {
	const loopEnabled = env.NYCODE_LOOP_GUARD === "1";
	const streamEditEnabled = env.NYCODE_STREAM_EDIT_GUARD === "1";
	const generatedEnabled = env.NYCODE_GENERATED_GUARD === "1";
	if (!loopEnabled && !streamEditEnabled && !generatedEnabled) return;

	const loop = new ToolCallLoopGuard();
	const warnedGenerated = new Set<string>();
	let streamAborts = 0;
	let checking = false;
	const checkedOldTexts = new Set<string>();
	let pendingRedirect: string | undefined;

	nycode.on("input", () => {
		loop.reset();
		streamAborts = 0;
		return undefined;
	});

	if (loopEnabled) {
		nycode.on("tool_result", (event) => {
			const text = event.content.map((block) => (block.type === "text" ? block.text : "")).join("");
			const redirect = loop.record(event.toolName, event.input, text);
			if (!redirect) return undefined;
			return { content: [...event.content, { type: "text", text: `\n\n${redirect}` }] };
		});
	}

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
			if (!pendingRedirect) return;
			const content = pendingRedirect;
			pendingRedirect = undefined;
			nycode.sendMessage({ customType: "stream-edit-guard", content, display: true }, { triggerTurn: true });
		});
	}
}
