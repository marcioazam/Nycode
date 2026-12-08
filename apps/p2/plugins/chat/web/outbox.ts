// Messages in flight: what a message sent from here looks like before the server shows it, and the conversation's
// outbox wiring (`useChatOutbox`): sending never waits for the connection, a refused message comes back to the composer.

import {
	BACKGROUND_CONTEXT,
	expandComposerText,
	fileReferences,
	isChordError,
	liveWith,
	plainReferences,
	renameReferences,
	whenLive,
} from "@p2/app/v1";
import {
	conversationRoute,
	errorText,
	lightTap,
	type PickedFile,
	referencedFiles,
	releaseFilePreviews,
	retainFilePreviews,
	type Transcript,
	type useComposerState,
	type useHost,
	type useNavigation,
} from "@p2/app/v1/web";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { SessionTree } from "../../tree/contract.ts";
import type { ChatParticipant } from "../contract.ts";
import { type Outgoing, outboxOf } from "../drafts/outbox.ts";

/** An upload the server answered with an error status. */
class UploadError extends Error {
	readonly status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

/** Uploads a file to the session (the files plugin's route); returns its upload ID. */
async function upload(session: string, file: File): Promise<string> {
	const query = new URLSearchParams({ session, name: file.name });
	const response = await fetch(`/upload?${query}`, { method: "POST", body: file, credentials: "same-origin" });
	const result = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
	if (!response.ok || !result.id)
		throw new UploadError(`Upload of ${file.name} failed: ${result.error ?? response.status}`, response.status);
	return result.id;
}

/**
 * Whether a failed send refuses the message for good: not allowed, invalid (a template that does not exist), an upload
 * the server rejects. Anything else (the connection, a restarting worker) is retried by the outbox.
 */
export function refused(error: unknown): boolean {
	if (error instanceof UploadError) return error.status >= 400 && error.status < 500;
	return isChordError(error) && ["forbidden", "invalid", "contract_mismatch", "upgrade_required"].includes(error.code);
}

/** The owner on an outgoing message before the transcript has shown one of theirs (the default owner name). */
export const OWNER_AUTHOR = { kind: "owner", id: "owner", name: "Owner" } as const;

/** A message sent from here as the transcript will show it, until the server shows it (outbox.ts). */
export function outgoingItem(
	id: string,
	text: string,
	author: Outgoing["item"]["author"],
	files: readonly PickedFile[] = [],
): Outgoing["item"] {
	return {
		type: "user",
		key: `outgoing-${id}`,
		text,
		images: [],
		// Its files show where their references are.
		files: [],
		...(files.length ? { attachmentIds: files.map((file) => file.key) } : {}),
		...(author ? { author } : {}),
	};
}

/** Retains image preview URLs for a queued message and returns an idempotent releaser for the outbox. */
export function holdOutgoingPreviews(files: readonly PickedFile[]): (() => void) | undefined {
	if (!files.some((file) => file.preview)) return undefined;
	retainFilePreviews(files);
	let released = false;
	return () => {
		if (released) return;
		released = true;
		releaseFilePreviews(files);
	};
}

/** A transcript of only messages sent from here: what shows before the server has the conversation (a new session). */
export const outgoingTranscript = (messages: readonly Outgoing[]): Transcript => ({
	items: messages.map((message) => message.item),
	earlier: false,
	busy: false,
	working: false,
	compactions: [],
	queued: [],
	agent: {},
});

/** Joins restored texts and the current draft into one draft, skipping empty parts. */
export const joinDraft = (...parts: readonly string[]): string => parts.filter((part) => part.trim()).join("\n\n");

/**
 * The conversation's outbox (drafts/outbox.ts): the messages sent from here that the server does not show yet, shown as
 * they will look; the sender once the chat object is live; `send`/`sendInBranch`/`stop` for the composer.
 */
export function useChatOutbox({
	sessionId,
	conversationId,
	host,
	nav,
	writer,
	live,
	busy,
	transcript,
	newestEntry,
	author,
	owner,
	draft,
	files,
	replying,
	canWrite,
	fail,
	restore,
	restoreFiles,
	setDraft,
	setFiles,
	setReplyTo,
	setError,
	setStopped,
}: {
	sessionId: string;
	conversationId: number;
	host: ReturnType<typeof useHost>;
	nav: ReturnType<typeof useNavigation>;
	writer: ChatParticipant | undefined;
	/** The chat object is live and this visitor may write: the outbox sends. */
	live: boolean;
	busy: boolean;
	transcript: Transcript | undefined;
	newestEntry: number;
	author: Outgoing["item"]["author"];
	owner: boolean;
	draft: string;
	files: ReturnType<typeof useComposerState>["files"];
	replying: { entryId: number; name: string } | undefined;
	canWrite: boolean;
	fail: (error: unknown) => void;
	restore: (texts: readonly string[], after?: boolean) => void;
	restoreFiles: ReturnType<typeof useComposerState>["restoreFiles"];
	setDraft: ReturnType<typeof useComposerState>["setDraft"];
	setFiles: ReturnType<typeof useComposerState>["setFiles"];
	setReplyTo: ReturnType<typeof useComposerState>["setReplyTo"];
	setError: ReturnType<typeof useComposerState>["setError"];
	setStopped: ReturnType<typeof useComposerState>["setStopped"];
}) {
	// Messages sent from here that the server does not show yet (outbox.ts): shown as they will look, a person's
	// message at the end, or a queued input while a run is busy. An accepted one is shown by the server once the view
	// has an entry newer than any before it was sent, or, if a run was busy when its send started, once its queued input
	// is listed. One sent to an idle conversation is listed as queued only until the run it starts takes it, and the
	// server's state can arrive before the send's answer: it stays a message until its entry shows, never turning into a
	// queued row for a moment (the composer would move).
	const outbox = outboxOf(`${sessionId}#${conversationId}`);
	const outgoing = useSyncExternalStore(outbox.subscribe, outbox.snapshot);
	const newest = useRef(newestEntry);
	newest.current = newestEntry;
	// Where each message's first send started: the newest entry then, and whether no run was busy (written by the sender).
	const started = useRef(new Map<string, { after: number; idle: boolean }>()).current;
	const queuedIds = useMemo(() => new Set(transcript?.queued.map((item) => item.id)), [transcript]);
	const shownByServer = useCallback(
		(message: Outgoing) =>
			message.sent !== undefined &&
			((!started.get(message.id)?.idle && queuedIds.has(message.sent.submissionId)) ||
				newestEntry > message.sent.after),
		[started, queuedIds, newestEntry],
	);
	useEffect(() => {
		outbox.settle(shownByServer);
		for (const id of started.keys()) if (!outgoing.some((message) => message.id === id)) started.delete(id);
	}, [outbox, shownByServer, started, outgoing]);
	// Not shown by the server yet; a message in flight whose entry has arrived before the answer already is.
	const pending = useMemo(
		() =>
			outgoing.filter((message) => {
				const start = started.get(message.id);
				return !shownByServer(message) && (!start || newestEntry <= start.after);
			}),
		[outgoing, shownByServer, started, newestEntry],
	);
	const pendingQueued = useMemo(
		() => (busy ? pending.filter((message) => !started.get(message.id)?.idle) : []),
		[pending, busy, started],
	);
	// The server's queued inputs, without those still shown as messages sent from here.
	const serverQueued = useMemo(() => {
		const sentIds = new Set(pending.map((message) => message.sent?.submissionId));
		return transcript?.queued.filter((item) => !sentIds.has(item.id)) ?? [];
	}, [transcript, pending]);
	// Before the server shows the conversation (a new session's first message), the messages sent from here show alone.
	const shown = useMemo(() => {
		const messages = pending.filter((message) => !pendingQueued.includes(message));
		if (!messages.length) return transcript;
		return transcript
			? { ...transcript, items: [...transcript.items, ...messages.map((message) => message.item)] }
			: outgoingTranscript(messages);
	}, [transcript, pending, pendingQueued]);
	/**
	 * Sends the composer's message without waiting for the connection: it leaves the composer and shows at once, and
	 * the outbox delivers it when it can (outbox.ts). Sending keeps the reader's scroll position; the scroll-down button
	 * follows the answer when wanted.
	 */
	const send = (whenBusy: "steer" | "followUp") => {
		const text = draft.trim();
		if (!text || !canWrite) return;
		lightTap();
		setStopped(undefined);
		const id = crypto.randomUUID();
		const picked = referencedFiles(text, files);
		const release = holdOutgoingPreviews(picked);
		outbox.add({
			id,
			text,
			files: picked,
			whenBusy,
			...(replying ? { replyTo: replying } : {}),
			item: outgoingItem(id, text, author ?? (owner ? OWNER_AUTHOR : undefined), picked),
			...(release ? { release } : {}),
		});
		setDraft("");
		setFiles([]);
		setReplyTo(undefined);
	};
	/**
	 * Sends the composer's message in a new branch (docs/tree.md): the worker forks this conversation at its end and
	 * makes the fork the main one (`SessionTree.branch`, labelled with the message); the message then goes to the fork's
	 * outbox and the view follows. This conversation keeps ending where it did. A refused branch puts the message back.
	 */
	const sendInBranch = () => {
		const text = draft.trim();
		if (!text) return;
		lightTap();
		setStopped(undefined);
		const picked = referencedFiles(text, files);
		const release = holdOutgoingPreviews(picked);
		setDraft("");
		setFiles([]);
		setReplyTo(undefined);
		const held = host.hold(SessionTree, { session: sessionId }, BACKGROUND_CONTEXT);
		whenLive(held)
			.then(() => {
				const tree = liveWith(held);
				if (!tree) throw new Error("Only the owner branches the session");
				const label = plainReferences(text);
				return tree.branch({ conversation: conversationId, label }, BACKGROUND_CONTEXT);
			})
			.then(({ conversation }) => {
				const id = crypto.randomUUID();
				outboxOf(`${sessionId}#${conversation}`).add({
					id,
					text,
					files: picked,
					whenBusy: "steer",
					item: outgoingItem(id, text, author ?? OWNER_AUTHOR, picked),
					...(release ? { release } : {}),
				});
				void nav.replace(conversationRoute(nav.route, sessionId, conversation));
			})
			.catch((reason: unknown) => {
				restore([text]);
				restoreFiles(picked);
				release?.();
				setError(errorText(reason));
			})
			.finally(() => held.release());
	};
	// The outbox sends while this conversation's chat object is live; the latest values, for its sender.
	const latest = useRef({ chat: writer, host, sessionId, conversationId, busy });
	latest.current = { chat: writer, host, sessionId, conversationId, busy };
	useEffect(() => {
		if (!live) {
			outbox.connect(undefined);
			return;
		}
		outbox.connect({
			send: async (message) => {
				const { chat: current, host: client, sessionId: session, conversationId: conversation } = latest.current;
				if (!current) throw new Error("not connected");
				// The first try's: a retry after a lost answer must not count the entry the first one wrote.
				const start = started.get(message.id) ?? { after: newest.current, idle: !latest.current.busy };
				started.set(message.id, start);
				const { after } = start;
				// Uploads run side by side; one kept from an earlier try of this send is reused.
				const attachments = await Promise.all(
					message.files.map(async (file) => {
						if (file.session !== session) {
							delete file.uploaded;
							file.session = session;
						}
						file.uploaded ??= await upload(session, file.file);
						return file.uploaded;
					}),
				);
				// The references name the picked files by their keys; the session knows them by their upload IDs. The other
				// references are uploads already (a message brought back by Edit or from the queue): they go as they are.
				const uploads = new Map(message.files.map((file, index) => [file.key, attachments[index]!]));
				const referenced = renameReferences(message.text, (key) => uploads.get(key) ?? key);
				const ids = [...new Set(fileReferences(referenced).map((reference) => reference.id))];
				// `/template args` and `/skill:name args` expand on the session worker first (10.8).
				const text = referenced.startsWith("/")
					? await expandComposerText(client, session, conversation, referenced)
					: referenced;
				const { submissionId } = await current.send(
					{
						text,
						requestId: message.id,
						whenBusy: message.whenBusy,
						...(ids.length ? { attachments: ids } : {}),
						...(message.replyTo ? { replyTo: message.replyTo.entryId } : {}),
					},
					BACKGROUND_CONTEXT,
				);
				return { submissionId, after };
			},
			refused,
			restore: (message, error) => {
				restore([message.text]);
				restoreFiles(message.files);
				if (message.replyTo) setReplyTo((current) => current ?? message.replyTo);
				setError(errorText(error));
			},
		});
		return () => outbox.connect(undefined);
	}, [live, outbox, started, restore, restoreFiles, setReplyTo, setError]);
	// Leaving the page loses what the outbox has not delivered: the browser asks first.
	useEffect(() => {
		if (outgoing.every((message) => message.sent)) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [outgoing]);
	const stop = () => {
		// What the outbox has not sent comes back to the composer, as the server's queued inputs do.
		const unsent = outbox.takeUnsent();
		if (unsent.length) {
			const takenFiles = unsent.flatMap((message) => message.files);
			restore(unsent.map((message) => message.text));
			restoreFiles(takenFiles);
			for (const message of unsent) message.release?.();
		}
		if (!writer) return;
		void writer
			.stop(BACKGROUND_CONTEXT)
			.then(({ restored }) => {
				restore(restored);
				setStopped({ sessionId, conversationId });
			})
			.catch(fail);
	};
	return { outbox, shown, serverQueued, pendingQueued, send, sendInBranch, stop };
}
