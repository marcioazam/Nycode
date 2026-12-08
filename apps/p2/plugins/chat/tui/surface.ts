// The operations on the chat surface (core.ts): sending and shell commands, interrupts, branching (/tree, /fork,
// /clone), compaction, replies and attachments. Also the answers the launcher's grant-bound questions get (P5/P9).

import { randomUUID } from "node:crypto";
import type { LiveState } from "@nycode/durable";
import { BACKGROUND_CONTEXT, live, liveWith, type Ref, whenLive } from "@p2/app/v1";
import {
	type ChatSurfaceApi,
	identityKey,
	type ReplyTarget,
	TreeSelectorComponent,
	type TuiRuntime,
	TuiScope,
	type TuiSurface,
	UserMessageSelectorComponent,
} from "@p2/app/v1/tui";
import { MAX_ATTACHMENTS } from "../../files/contract.ts";
import { SESSIONS_OWNER } from "../../sessions/contract.ts";
import { SessionTree } from "../../tree/contract.ts";
import { CHAT_PARTICIPANT, SHELL_BUSY } from "../contract.ts";
import { ChatSurfaceCore, DOUBLE_CTRL_C_MS, DOUBLE_ESCAPE_MS } from "./core.ts";
import { type LauncherUpload, parseUpload } from "./uploads.ts";

export class ChatSurface extends ChatSurfaceCore implements TuiSurface, ChatSurfaceApi {
	constructor(runtime: TuiRuntime) {
		super(runtime);
		// What the launcher may ask for under a grant (P5: Ctrl+X copy, Ctrl+G external editor).
		this.stops.push(registerLauncherAnswers(this));
		this.update();
	}

	addAttachment(file: LauncherUpload): boolean {
		if (!this.identity || !this.participant()) return false;
		const list = this.attachments.get(this.identity) ?? [];
		if (list.length >= MAX_ATTACHMENTS || list.some((entry) => entry.id === file.id)) return false;
		this.attachments.set(this.identity, [...list, file]);
		this.runtime.changed();
		return true;
	}

	/** Removes the last attachment, or all of them. */
	detach(all = false): void {
		if (!this.identity) return;
		const list = this.attachments.get(this.identity) ?? [];
		this.attachments.set(this.identity, all ? [] : list.slice(0, -1));
		this.runtime.changed();
	}

	/**
	 * `!cmd`/`!!cmd`: runs the command (`Chat.shell`); one at a time, as Nycode. Its block shows as running at once and the
	 * editor clears; a refused command comes back to the editor with the error.
	 */
	shell(command: string, includeInContext: boolean): void {
		const ref = this.participant();
		const identity = this.identity;
		if (!ref || !identity || !this.start) {
			this.runtime.fail(this.readOnlyView ? "This conversation is read-only" : "Not connected yet");
			return;
		}
		if (this.shownShell?.running) {
			this.runtime.notify(SHELL_BUSY, "warning");
			return;
		}
		const draft = this.editor.getExpandedText();
		this.editor.addToHistory(draft.trim());
		this.editor.setText("");
		this.runtime.drafts.set(identity, "");
		this.runtime.clearNotices();
		this.scroll.scrollToEnd();
		const requestId = randomUUID();
		const guess = {
			id: requestId,
			command,
			author: { ...this.ownAuthor(), id: "" },
			includeInContext,
			output: "",
			truncated: false,
			running: true,
			cancelled: false,
		};
		this.runtime.perform(
			this.start(guess, ref.shell({ command, includeInContext, requestId }, BACKGROUND_CONTEXT)).catch((error) => {
				this.restore(identity, [draft]);
				throw error;
			}),
		);
	}

	/**
	 * Sends the editor's message the way the web's outbox does: it leaves the editor and shows in the transcript (the
	 * queue while a run is busy) at once, and is delivered once the conversation is live (a reload, a reconnect). A
	 * refused message comes back to the editor with the error; a retry of the same text reuses its request ID, so it
	 * is admitted once.
	 */
	send(mode: "steer" | "followUp"): void {
		const text = this.editor.getExpandedText().trim();
		const identity = this.identity;
		const files = identity ? (this.attachments.get(identity) ?? []) : [];
		const ref = this.ref;
		if ((!text && !files.length) || !identity || !ref || !this.sending) return;
		if (this.readOnlyView) {
			this.runtime.fail("This conversation is read-only");
			return;
		}
		const draft = this.editor.getExpandedText();
		let submission = this.runtime.submissions.get(identity);
		if (submission?.text !== text || submission.mode !== mode) {
			submission = { text, mode, id: randomUUID() };
			this.runtime.submissions.set(identity, submission);
		}
		const replyTo = this.canReply ? this.replyTo : undefined;
		this.attachments.set(identity, []);
		this.replyTo = undefined;
		this.editor.addToHistory(text);
		this.editor.setText("");
		this.runtime.drafts.set(identity, "");
		this.runtime.clearNotices();
		this.scroll.scrollToEnd();
		const sent = submission;
		const delivered = (async () => {
			try {
				// Waits through a connecting conversation; calls made while it reconnects wait for it too.
				await whenLive(ref);
				const writer = liveWith(ref, ...CHAT_PARTICIPANT);
				if (!writer) throw new Error("This conversation is read-only");
				await writer.send(
					{
						text,
						requestId: sent.id,
						whenBusy: mode,
						...(files.length ? { attachments: files.map((file) => file.id) } : {}),
						...(replyTo ? { replyTo: replyTo.entryId } : {}),
					},
					BACKGROUND_CONTEXT,
				);
				if (this.runtime.submissions.get(identity) === sent) this.runtime.submissions.delete(identity);
			} catch (error) {
				this.restore(identity, [draft]);
				this.attachments.set(identity, [...files, ...(this.attachments.get(identity) ?? [])]);
				if (identity === this.identity) this.replyTo ??= replyTo;
				throw error;
			}
		})();
		this.runtime.perform(this.sending({ id: sent.id, text, mode, files }, delivered));
	}

	/**
	 * `app.message.followUp` (Alt+Enter): while a run is busy (or before the transcript says), a follow-up; idle, the
	 * owner's message in the main conversation goes to a new branch (`sendInBranch`); elsewhere it is sent as Enter does.
	 */
	sendAlternate(): void {
		const session = this.session;
		if (!this.current || this.current.busy) this.send("followUp");
		else if (
			session &&
			this.runtime.role === "owner" &&
			this.conversation === this.runtime.mainOf(session) &&
			this.view?.entries.length
		)
			this.sendInBranch(session);
		else this.send("steer");
	}

	/**
	 * Sends the editor's message in a new branch (docs/tree.md): the worker forks this conversation at its end and makes
	 * the fork the main one (`SessionTree.branch`, labelled with the message); the message and its attachments move to
	 * the fork, which is shown, and are sent there. This conversation keeps ending where it did. The editor keeps the
	 * message until the fork exists, so a refused branch leaves it there.
	 */
	private sendInBranch(session: string): void {
		const identity = this.identity;
		const draft = this.editor.getExpandedText();
		const files = identity ? (this.attachments.get(identity) ?? []) : [];
		if ((!draft.trim() && !files.length) || !identity) return;
		const runtime = this.runtime;
		const from = this.conversation;
		const held = this.sessionTree(session);
		runtime.perform(
			(async () => {
				await whenLive(held);
				const owner = live(held);
				if (!owner) throw new Error("Only the owner branches the session");
				const label = draft.trim() || files.map((file) => file.name).join(", ");
				const { conversation } = await owner.branch({ conversation: from, label }, BACKGROUND_CONTEXT);
				const target = identityKey(session, conversation);
				runtime.drafts.set(target, draft);
				this.attachments.set(target, files);
				this.attachments.set(identity, []);
				if (this.identity === identity) this.editor.setText("");
				runtime.drafts.set(identity, "");
				runtime.navigate("chat", session, conversation);
				// The fork is shown (the session row's new `main`, pushed before this answer, may have switched to it with an
				// empty editor): it is sent there. Else it waits in that conversation's editor.
				if (this.disposed || this.identity !== target) return;
				this.editor.setText(draft);
				this.send("steer");
			})(),
		);
	}

	/**
	 * `app.interrupt` (Nycode's Escape): aborts a running compaction and stops the generation; the caller's own queued
	 * texts come back to the editor.
	 */
	interrupt(): void {
		const ref = this.participant();
		const identity = this.identity;
		if (!ref || !identity) return;
		const live = this.view?.docs["nycode.live"] as unknown as LiveState | undefined;
		const shell = this.liveShell;
		// Nycode's order: a running agent, a running command, bash mode's text, then the double Escape on an empty editor.
		if (!live?.run && !live?.compactions?.length) {
			if (shell?.running) {
				this.runtime.perform(ref.abortShell({ shellId: shell.id }, BACKGROUND_CONTEXT));
				return;
			}
			if (this.editor.getText().trimStart().startsWith("!")) {
				this.editor.setText("");
				this.runtime.drafts.set(identity, "");
				this.syncBorder();
				return;
			}
			if (!this.editor.getText().trim()) this.doubleEscape();
		}
		if (live?.compactions?.length) this.runtime.perform(ref.abortCompaction(BACKGROUND_CONTEXT));
		if (live?.run || !live?.compactions?.length)
			this.runtime.perform(ref.stop(BACKGROUND_CONTEXT).then(({ restored }) => this.restore(identity, restored)));
	}

	/** Nycode's `doubleEscapeAction` (default "tree"): "tree" opens `/tree`, "fork" `/fork`'s picker. */
	private doubleEscape(): void {
		const action = this.runtime.ctx.settings.doubleEscapeAction ?? "tree";
		if (action === "none" || this.runtime.role !== "owner") return;
		const now = Date.now();
		if (now - this.lastEscape < DOUBLE_ESCAPE_MS) {
			this.lastEscape = 0;
			if (action === "fork") this.openFork();
			else this.openTree();
		} else this.lastEscape = now;
	}

	/**
	 * Nycode's `/tree` (docs/tree.md): the session's branches as one tree; Enter continues the session at the chosen
	 * message (`SessionTree.navigate`), a user message waiting in the editor of the conversation it switched to. The
	 * label key renames the selected message's branch (`SessionTree.rename`); a null label shows the session title.
	 */
	openTree(): void {
		const runtime = this.runtime;
		const session = this.session;
		if (!session) return;
		const title = () => this.rows.find((row) => row.id === session)?.title ?? "";
		const held = this.sessionTree(session);
		runtime.perform(
			(async () => {
				await whenLive(held);
				const owner = live(held);
				if (!owner) throw new Error("Only the owner switches branches");
				const tree = await owner.tree(BACKGROUND_CONTEXT);
				const selector: TreeSelectorComponent = new TreeSelectorComponent(
					runtime.ctx,
					tree.nodes,
					tree.current,
					new Map(tree.branches.map((branch) => [branch.conversation, branch.label ?? title()])),
					(entry) => {
						overlay.close();
						runtime.perform(
							owner.navigate({ entry }, BACKGROUND_CONTEXT).then(({ conversation, text }) => {
								const identity = identityKey(session, conversation);
								if (text !== null) runtime.drafts.set(identity, text);
								runtime.navigate("chat", session, conversation);
								// Already shown (the session continues in the same conversation): the editor takes the text now.
								if (text !== null && !this.disposed && this.identity === identity) this.editor.setText(text);
							}),
						);
					},
					() => overlay.close(),
					// The label shows at once; a refused rename puts the old one back.
					(conversation, label) => {
						const before = tree.branches.find((branch) => branch.conversation === conversation)?.label ?? title();
						selector.setLabel(conversation, label || title());
						owner.rename({ conversation, label: label || null }, BACKGROUND_CONTEXT).catch((error: unknown) => {
							selector.setLabel(conversation, before);
							runtime.fail(error);
						});
					},
				);
				const overlay = runtime.ctx.overlay("tree", selector, { width: "100%", anchor: "bottom-center" });
			})(),
		);
	}

	/** The session's `SessionTree`: one reference per viewed session, which `/tree`, its actions and branching reuse. */
	private sessionTree(session: string): Ref<typeof SessionTree> {
		if (this.tree?.session !== session) {
			this.tree?.scope.dispose();
			const scope = new TuiScope(this.runtime);
			this.tree = { session, scope, ref: scope.watch(SessionTree, { session }, () => {}) };
		}
		return this.tree.ref;
	}

	/**
	 * Nycode's `/fork`: pick a person's message of the loaded transcript; a new session holds what came before it and the
	 * message waits in its editor (`Sessions.fork`). The main conversation only.
	 */
	openFork(): void {
		const runtime = this.runtime;
		const session = this.session;
		if (!session) return;
		if (this.conversation !== runtime.mainOf(session)) {
			runtime.notify("Forking a subagent conversation is not supported yet", "warning");
			return;
		}
		const messages = (this.current?.items ?? []).flatMap((item) =>
			item.type === "user" && item.entryId !== undefined && item.text.trim()
				? [{ id: item.entryId, text: item.text }]
				: [],
		);
		if (!messages.length) {
			runtime.notify("No messages to fork from");
			return;
		}
		const overlay = runtime.ctx.overlay(
			"fork",
			new UserMessageSelectorComponent(
				runtime.ctx,
				messages,
				(id) => {
					overlay.close();
					const text = messages.find((message) => message.id === id)?.text ?? "";
					const catalog = liveWith(this.catalog, ...SESSIONS_OWNER);
					if (!catalog) return;
					// The forked message waits in the new session's editor.
					this.openCopy(
						session,
						(copy) =>
							catalog.fork(
								{ id: session, conversation: this.conversation, before: id, copy },
								BACKGROUND_CONTEXT,
							),
						text,
					);
				},
				() => overlay.close(),
				messages.at(-1)?.id,
			),
			{ width: "100%", anchor: "bottom-center" },
		);
	}

	/** Nycode's `/clone`: the whole session as a new one (`Sessions.clone`), opened at once. */
	cloneSession(): void {
		const session = this.session;
		const catalog = liveWith(this.catalog, ...SESSIONS_OWNER);
		if (!session || !catalog) return;
		this.openCopy(session, (copy) => catalog.clone({ id: session, copy }, BACKGROUND_CONTEXT));
	}

	/**
	 * Opens a copy of `session` (a clone, a fork) at once: this TUI chooses its ID (`copy`), the new conversation shows
	 * loading while its files are copied (a job; its worker starts after), with `draft` in its editor. A refused copy
	 * returns to `session` with the error.
	 */
	private openCopy(session: string, call: (copy: string) => Promise<unknown>, draft?: string): void {
		const runtime = this.runtime;
		const copy = randomUUID();
		if (draft !== undefined) runtime.drafts.set(identityKey(copy, 1), draft);
		runtime.navigate("chat", copy, 1);
		call(copy).catch((error: unknown) => {
			if (runtime.session === copy) runtime.navigate("chat", session);
			runtime.fail(error);
		});
	}

	/** `/compact [instructions]`: summarize earlier context now (Escape aborts it); its indicator shows at once. */
	compact(instructions?: string): void {
		const ref = this.participant();
		if (!ref || !this.compactNow) return;
		this.runtime.perform(
			this.compactNow(
				true,
				ref.compact(instructions?.trim() ? { instructions: instructions.trim() } : {}, BACKGROUND_CONTEXT),
			),
		);
	}

	/** `/new-context [handoff]`: a new context, starting with the handoff text when given (owner). */
	newContext(handoff?: string): void {
		const ref = this.participant();
		if (!ref) return;
		this.runtime.perform(
			ref
				.reset(handoff?.trim() ? { handoff: handoff.trim() } : {}, BACKGROUND_CONTEXT)
				.then(() => this.runtime.notify("Started a new context")),
		);
	}

	/** `app.clear` (Nycode's Ctrl+C): clears the editor; a second press within 500 ms exits. */
	clear(): void {
		const now = Date.now();
		if (now - this.lastCtrlC < DOUBLE_CTRL_C_MS) {
			this.lastCtrlC = 0;
			this.runtime.onExit();
			return;
		}
		this.lastCtrlC = now;
		this.editor.setText("");
		if (this.identity) this.runtime.drafts.set(this.identity, "");
	}

	/**
	 * `app.message.dequeue` (Nycode's Alt+Up): every queued input of the caller back to the editor, in order, before the
	 * current text; other people's stay queued (`Chat.dequeueOwn`).
	 */
	dequeueOwn(): void {
		const ref = this.participant();
		const identity = this.identity;
		if (!ref || !identity) return;
		this.runtime.perform(
			ref.dequeueOwn(BACKGROUND_CONTEXT).then(({ restored, skipped }) => {
				this.restore(identity, restored);
				if (skipped)
					this.runtime.notify(
						`${skipped} queued message${skipped === 1 ? " was" : "s were"} already sent`,
						"warning",
					);
				else if (!restored.length) this.runtime.notify("No queued messages of yours");
			}),
		);
	}

	/** Chat mode switched replies on or off (chat-mode's composer chip). */
	setCanReply(enabled: boolean, mentionName = "Nycode"): void {
		if (enabled === this.canReply && mentionName === this.mentionName) return;
		this.canReply = enabled;
		this.mentionName = mentionName;
		if (!enabled) this.replyTo = undefined;
		this.runtime.changed();
	}

	/** The next send answers this entry (chat mode); undefined cancels. */
	setReplyTo(target: { entryId: number; name: string } | undefined): void {
		this.replyTo = target;
		this.runtime.changed();
	}

	/** Messages a reply can answer: people's and Nycode's committed messages, newest first. */
	replyTargets(): ReplyTarget[] {
		return (this.current?.items ?? [])
			.flatMap((item) =>
				item.type === "user" && item.entryId !== undefined
					? [{ entryId: item.entryId, name: item.author?.name ?? item.peer?.title ?? "You", excerpt: item.text }]
					: item.type === "assistant" && item.entryId !== undefined
						? [
								{
									entryId: item.entryId,
									name: "Nycode",
									excerpt: item.message.content
										.flatMap((part) => (part.type === "text" ? [part.text] : []))
										.join(" "),
								},
							]
						: [],
			)
			.toReversed()
			.slice(0, 50);
	}
}

/**
 * Answers to the launcher's grant-bound questions (section 3.1 rule 4, `externalEditor`): the text Ctrl+X copies, and
 * the editor text for Ctrl+G and its result. Only the mounted chat surface answers; the launcher drops results of a
 * grant that ended (navigation, swap).
 */
function registerLauncherAnswers(surface: ChatSurface): () => void {
	const answers = surface.runtime.launcherAnswers;
	const own: [string, (payload: unknown) => unknown][] = [
		["copyText", () => ({ text: surface.lastAssistantText() ?? "" })],
		// Ctrl+V and p2.attach: the launcher uploaded a local file after its own confirmation.
		[
			"attached",
			(payload) => {
				const file = parseUpload(payload);
				return { added: file ? surface.addAttachment(file) : false };
			},
		],
		["editorText", () => (surface.editable ? { text: surface.editor.getExpandedText() } : null)],
		[
			"editorResult",
			(payload) => {
				const text =
					payload && typeof payload === "object" && "text" in payload && typeof payload.text === "string"
						? payload.text
						: undefined;
				if (text === undefined || !surface.editable) return { applied: false };
				surface.editor.setText(text);
				surface.runtime.changed();
				return { applied: true };
			},
		],
	];
	for (const [kind, answer] of own) answers.set(kind, answer);
	return () => {
		for (const [kind, answer] of own) if (answers.get(kind) === answer) answers.delete(kind);
	};
}
