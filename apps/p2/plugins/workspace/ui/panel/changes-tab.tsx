import { ChevronIcon, type WorkspaceFileRoute } from "@p2/app/v1/web";
import type { ReactNode, SetStateAction } from "react";
import type { WorkspaceCommit, WorkspaceResult } from "../../env/protocol.ts";
import type { ReviewComment } from "../file.tsx";
import { ago, type ChangeNode, changeTree, describe, type Loaded, letter } from "./util.tsx";

/** The Changes tab: uncommitted changes and the branch's commits, or one open commit's detail. */
export function ChangesTab({
	status,
	log,
	openCommit,
	commitDetail,
	collapsed,
	setCollapsed,
	selection,
	split,
	setSelection,
	setOpenCommit,
	comments,
	loadMore,
}: {
	status: Loaded<Extract<WorkspaceResult, { kind: "status" }>>;
	log: {
		commits: WorkspaceCommit[];
		more: boolean;
		upstream?: string | undefined;
		error?: string | undefined;
	};
	openCommit: string | undefined;
	commitDetail: Loaded<Extract<WorkspaceResult, { kind: "commit" }>>;
	collapsed: ReadonlySet<string>;
	setCollapsed: (next: SetStateAction<ReadonlySet<string>>) => void;
	selection: WorkspaceFileRoute | undefined;
	split: boolean;
	setSelection: (next: WorkspaceFileRoute | undefined) => void;
	setOpenCommit: (hash: string | undefined) => void;
	comments: ReviewComment[];
	loadMore: () => void;
}) {
	const value = status.value;
	const render = (nodes: ChangeNode[], depth: number, commit?: string): ReactNode[] =>
		nodes.flatMap((node) => {
			const indent = { paddingLeft: `calc(var(--x) + ${depth * 14}px)` };
			if (node.change) {
				const change = node.change;
				return [
					<button
						type="button"
						key={node.path}
						className="workspace-row"
						style={indent}
						title={`${describe(change.status)}${change.from ? ` from ${change.from}` : ""}`}
						aria-current={
							split && selection?.path === change.path && selection.commit === commit ? "true" : undefined
						}
						onClick={() => setSelection({ path: change.path, view: "changes", ...(commit ? { commit } : {}) })}
					>
						<span className={`workspace-status status-${letter(change.status)}`}>{letter(change.status)}</span>
						<span className="workspace-name">{node.name}</span>
						{(() => {
							const count = comments.filter(
								(comment) => comment.path === change.path && comment.commit === commit,
							).length;
							return count ? (
								<small className="comment-count" title="Has review comments">
									{count} comment{count === 1 ? "" : "s"}
								</small>
							) : null;
						})()}
					</button>,
				];
			}
			const open = !collapsed.has(node.path);
			return [
				<button
					type="button"
					key={node.path}
					className="workspace-row directory"
					style={indent}
					aria-expanded={open}
					onClick={() =>
						setCollapsed((current) => {
							const next = new Set(current);
							if (open) next.add(node.path);
							else next.delete(node.path);
							return next;
						})
					}
				>
					<span className={`chev ${open ? "open" : ""}`}>
						<ChevronIcon size={12} />
					</span>
					<span className="workspace-name">{node.name}</span>
				</button>,
				...(open ? render(node.children, depth + 1, commit) : []),
			];
		});
	const detail = commitDetail.key === `commit:${openCommit}` ? commitDetail : undefined;
	const summary = log.commits.find((entry) => entry.hash === openCommit);
	return openCommit ? (
		<div className="workspace-view">
			<div className="workspace-bars">
				<div className="workspace-bar">
					<button
						type="button"
						className="icon-button back"
						onClick={() => setOpenCommit(undefined)}
						aria-label="Back"
					>
						<ChevronIcon size={18} />
					</button>
					<span className="workspace-path">{summary?.subject ?? openCommit.slice(0, 8)}</span>
					<span className="workspace-commit mono">{openCommit.slice(0, 8)}</span>
				</div>
			</div>
			{detail?.error ? (
				<p className="notice error workspace-note">{detail.error}</p>
			) : !detail?.value ? (
				<div className="spinner large" />
			) : (
				<>
					<div className="commit-meta">
						<span className="muted">
							{detail.value.author} · {new Date(detail.value.time).toLocaleString()}
							{summary?.unpushed ? " · not pushed" : ""}
						</span>
						{detail.value.message.includes("\n") && (
							<pre className="commit-message">{detail.value.message.split("\n").slice(1).join("\n").trim()}</pre>
						)}
					</div>
					<div className="workspace-list">
						{render(changeTree(detail.value.changes), 0, openCommit)}
						{!detail.value.changes.length && <p className="notice workspace-note">No file changes.</p>}
						{detail.value.truncated && <p className="notice workspace-note">Change list truncated.</p>}
					</div>
				</>
			)}
		</div>
	) : status.error ? (
		<p className="notice error workspace-note">{status.error}</p>
	) : !value ? (
		<div className="spinner large" />
	) : !value.repo ? (
		<p className="notice workspace-note">Not a git repository.</p>
	) : (
		<>
			<p className="workspace-crumbs mono muted">
				{value.branch ?? "detached"}
				{log.upstream ? ` → ${log.upstream}` : ""}
			</p>
			{value.changes.length > 0 && (
				<>
					<h3 className="workspace-section">Uncommitted</h3>
					<div className="workspace-list">
						{render(changeTree(value.changes), 0)}
						{value.truncated && <p className="notice workspace-note">Change list truncated.</p>}
					</div>
				</>
			)}
			<h3 className="workspace-section">Commits</h3>
			<div className="workspace-list">
				{log.commits.map((entry) => (
					<button
						type="button"
						key={entry.hash}
						className={`workspace-row commit-row ${entry.unpushed ? "unpushed" : ""}`}
						title={entry.unpushed ? "Not pushed" : undefined}
						onClick={() => setOpenCommit(entry.hash)}
					>
						<span className="commit-dot" />
						<span className="workspace-name">
							{entry.subject}
							<br />
							<span className="muted">
								{entry.short} · {entry.author} · {ago(entry.time)}
							</span>
						</span>
					</button>
				))}
				{log.error && <p className="notice error workspace-note">{log.error}</p>}
				{!log.commits.length && !log.error && <p className="notice workspace-note">No commits.</p>}
				{log.more && (
					<button type="button" className="text-action workspace-note" onClick={loadMore}>
						Load more commits
					</button>
				)}
			</div>
		</>
	);
}
