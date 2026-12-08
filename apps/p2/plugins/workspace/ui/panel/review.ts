import { type SetStateAction, useEffect, useRef, useState } from "react";
import { type CommentEditor, type ReviewComment, reviewMessage } from "../file.tsx";
import { persistComments, readComments } from "./util.tsx";

/**
 * Draft review comments of one conversation: they survive reloads, per conversation, until sent or discarded;
 * the open comment box (new or edit) is kept too, so a reload mid-typing loses nothing.
 */
export function useReviewComments(
	sessionId: string,
	conversationId: number,
	onSend: ((text: string) => Promise<void>) | undefined,
) {
	// Draft review comments survive reloads, per conversation, until sent or discarded.
	const commentsKey = `nycode-review:${sessionId}:${conversationId}`;
	const commentsKeyRef = useRef(commentsKey);
	commentsKeyRef.current = commentsKey;
	const [comments, setCommentsState] = useState<ReviewComment[]>([]);
	useEffect(() => {
		setCommentsState(readComments(commentsKey));
	}, [commentsKey]);
	const setComments = (next: SetStateAction<ReviewComment[]>) => {
		const key = commentsKey;
		setCommentsState((current) => {
			const resolved = typeof next === "function" ? next(current) : next;
			persistComments(key, resolved);
			return resolved;
		});
	};
	// The open comment box (new or edit) is kept too, so a reload mid-typing loses nothing.
	const editorKey = `nycode-review-editor:${sessionId}:${conversationId}`;
	const [editor, setEditorState] = useState<CommentEditor>();
	useEffect(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(editorKey) ?? "null");
			setEditorState(saved && typeof saved === "object" ? (saved as CommentEditor) : undefined);
		} catch {
			setEditorState(undefined);
		}
	}, [editorKey]);
	const setEditor = (next: CommentEditor | undefined) => {
		setEditorState(next);
		if (next) localStorage.setItem(editorKey, JSON.stringify(next));
		else localStorage.removeItem(editorKey);
	};
	const commented = new Set(comments.map((comment) => comment.path));
	// Sorted by file and line, so the agent reads them in order; sent comments leave the drafts.
	const send = (batch: ReviewComment[]) => {
		if (!onSend || sending || !batch.length) return;
		setSending(true);
		const ids = new Set(batch.map((comment) => comment.id));
		const key = commentsKey;
		onSend(reviewMessage(batch.toSorted((a, b) => a.path.localeCompare(b.path) || a.end - b.end)))
			.then(() => {
				if (commentsKeyRef.current === key) {
					setComments((current) => current.filter((comment) => !ids.has(comment.id)));
				} else {
					persistComments(
						key,
						readComments(key).filter((comment) => !ids.has(comment.id)),
					);
				}
			})
			.catch(() => {})
			.finally(() => setSending(false));
	};
	const [sending, setSending] = useState(false);
	return { comments, setComments, editor, setEditor, commented, send, sending };
}
