import { CloseIcon, pressVerb, upperFirst, type WorkspaceRoute } from "@p2/app/v1/web";
import type { SetStateAction } from "react";
import type { ReviewComment } from "../file.tsx";

/** The Comments tab: the draft review comments, each opening its file, until sent or discarded. */
export function CommentsTab({
	comments,
	step,
	onSend,
	sending,
	send,
	setComments,
	pointer,
}: {
	comments: ReviewComment[];
	step: (next: Partial<WorkspaceRoute>) => void;
	onSend: ((text: string) => Promise<void>) | undefined;
	sending: boolean;
	send: (batch: ReviewComment[]) => void;
	setComments: (next: SetStateAction<ReviewComment[]>) => void;
	pointer: Parameters<typeof pressVerb>[0];
}) {
	const ordered = comments.toSorted((a, b) => a.path.localeCompare(b.path) || a.end - b.end);
	return ordered.length ? (
		<div className="workspace-list">
			{ordered.map((comment) => (
				<div key={comment.id} className="comment-row">
					<button
						type="button"
						className="workspace-row"
						onClick={() =>
							// One step to the file (and its commit); Back returns to this list.
							step({
								file: {
									path: comment.path,
									view: comment.view,
									line: comment.end,
									...(comment.commit ? { commit: comment.commit } : {}),
								},
								commit: comment.commit,
							})
						}
					>
						<span className="workspace-name">
							<span className="muted">
								{comment.path}:{comment.end}
								{comment.commit ? ` @${comment.commit.slice(0, 8)}` : ""}
								{comment.view === "changes" ? " (diff)" : ""}
							</span>
							<br />
							<span className="comment-quote">{comment.quote}</span>
							<br />
							<span className="comment-text">{comment.text}</span>
						</span>
					</button>
					<span className="comment-actions">
						{onSend && (
							<button type="button" className="text-action" disabled={sending} onClick={() => send([comment])}>
								Send
							</button>
						)}
						<button
							type="button"
							className="icon-button"
							aria-label="Delete comment"
							onClick={() => setComments((current) => current.filter((entry) => entry.id !== comment.id))}
						>
							<CloseIcon />
						</button>
					</span>
				</div>
			))}
		</div>
	) : (
		<p className="notice workspace-note">
			No unsent comments. {upperFirst(pressVerb(pointer))} a line number in a file or diff to comment.
		</p>
	);
}
