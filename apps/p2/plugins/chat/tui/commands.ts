// Chat's TUI commands (p2-tui-port.md section 6.3), ported from the p2.* actions to Nycode's ids. They reach the live
// surface through `ctx.surface("chat")`, so a facet reload never leaves a stale handler.
import type { TuiCommand, TuiContext } from "@p2/app/v1/tui";
import { ChatSurface } from "./surface.ts";
import { parseUpload } from "./uploads.ts";

const chat = (ctx: TuiContext): ChatSurface | undefined => {
	const surface = ctx.surface("chat");
	return surface instanceof ChatSurface ? surface : undefined;
};

export const CHAT_COMMANDS: Record<string, TuiCommand> = {
	"app.interrupt": {
		title: "Stop the agent",
		category: "Chat",
		// nycode: Escape closes the editor's autocomplete first, and aborts a running compaction.
		when: "chat && participant && !autocomplete && !overlay",
		run: (ctx) => chat(ctx)?.interrupt(),
	},
	"app.clear": {
		title: "Clear editor",
		category: "Chat",
		// nycode: Ctrl+C clears the editor; a second press within 500 ms exits (ChatSurface.clear).
		when: "chat && editorFocused && !autocomplete && !overlay",
		run: (ctx) => chat(ctx)?.clear(),
	},
	// While a run is busy a follow-up; idle, the owner's message in a new branch (ChatSurface.sendAlternate).
	"app.message.followUp": {
		title: "Queue follow-up message, or send in a new branch when idle",
		category: "Chat",
		when: "chat && participant && !overlay",
		run: (ctx) => chat(ctx)?.sendAlternate(),
	},
	"app.message.dequeue": {
		title: "Restore your queued messages",
		category: "Chat",
		when: "chat && participant && !overlay",
		run: (ctx) => chat(ctx)?.dequeueOwn(),
	},
	"p2.chat.compact": {
		title: "Compact the context",
		category: "Session",
		when: "chat && participant && !overlay",
		slash: { name: "compact", argumentHint: "[instructions]" },
		run: (ctx, args) => chat(ctx)?.compact(args),
	},
	// Nycode's /tree: the session's branches (docs/tree.md).
	"app.session.tree": {
		title: "Continue the session from an earlier message",
		category: "Session",
		when: "chat && owner && !overlay",
		slash: { name: "tree" },
		run: (ctx) => chat(ctx)?.openTree(),
	},
	// Nycode's /fork and /clone as new sessions (Sessions.fork/clone; the server copies the store).
	"app.session.fork": {
		title: "Fork from a message into a new session",
		category: "Session",
		when: "chat && owner && !overlay",
		slash: { name: "fork" },
		run: (ctx) => chat(ctx)?.openFork(),
	},
	"p2.session.clone": {
		title: "Clone the session",
		category: "Session",
		when: "chat && owner && !overlay",
		slash: { name: "clone" },
		run: (ctx) => chat(ctx)?.cloneSession(),
	},
	"p2.chat.newContext": {
		title: "Start a new context",
		category: "Session",
		when: "chat && participant && owner && !overlay",
		slash: { name: "new-context", argumentHint: "[handoff]" },
		run: (ctx, args) => chat(ctx)?.newContext(args),
	},
	// P9: local files reach the server only through the launcher (its picker or a confirmation of the path).
	"p2.chat.attach": {
		title: "Attach a local file",
		category: "Chat",
		when: "chat && participant && !overlay",
		slash: { name: "attach", argumentHint: "[path]" },
		run: async (ctx, args) => {
			const result = await ctx.grant("attach", args ? { path: args } : {});
			const file = result.ok ? parseUpload(result.value) : undefined;
			if (file) chat(ctx)?.addAttachment(file);
			else if (!result.ok && result.error !== "denied") ctx.notify(`Not attached (${result.error})`, "warning");
		},
	},
	"p2.chat.detach": {
		title: "Remove the last attachment",
		category: "Chat",
		keys: "backspace",
		when: "chat && participant && editorEmpty && attachments && !overlay",
		run: (ctx) => chat(ctx)?.detach(),
	},
	"p2.chat.detachAll": {
		title: "Remove all attachments",
		category: "Chat",
		when: "chat && participant && attachments && !overlay",
		slash: { name: "detach" },
		run: (ctx) => chat(ctx)?.detach(true),
	},
	// Nycode's /copy (P5): the launcher shows the full text and copies only after a local confirmation (C grant).
	"p2.chat.copy": {
		title: "Copy the last answer",
		category: "Chat",
		when: "chat && !overlay",
		slash: { name: "copy" },
		run: async (ctx) => {
			const text = chat(ctx)?.lastAssistantText();
			if (!text) {
				ctx.notify("Nothing to copy yet", "warning");
				return;
			}
			const result = await ctx.grant("copy", { text: text.slice(0, 1024 * 1024), label: "the last answer" });
			if (!result.ok && result.error !== "denied") ctx.notify(`Not copied (${result.error})`, "warning");
		},
	},
};
