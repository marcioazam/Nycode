import { filePreview } from "@p2/app/v1";
import { QueryCache } from "@p2/app/v1/web";
import type { ReactNode } from "react";
import type { WorkspaceChange } from "../../env/protocol.ts";
import type { FileView, ReviewComment } from "../file.tsx";
import type { FuzzyMatch } from "../fuzzy.ts";

export const LOG_PAGE = 30;
/** Name filter results shown, best first. */
export const FILTER_RESULTS = 200;
/** Narrowest chat and file column for which a file opens beside the list instead of in its place. */
export const SPLIT_MIN = 480;
/** Workspace answers by session, conversation and query (see WorkspacePanel's load). */
export const results = new QueryCache<unknown>(300);
/** Expanded folders of the Files tree by session and conversation, kept while the page lives. */
export const expandedFolders = new Map<string, ReadonlySet<string>>();

/** `text` with the matched ranges emphasized; ranges may run past its end. */
export function Highlight({ text, matches }: { text: string; matches?: FuzzyMatch[] | undefined }) {
	const parts: ReactNode[] = [];
	let at = 0;
	for (const match of matches ?? []) {
		const start = Math.max(at, match.start);
		const end = Math.min(text.length, match.end);
		if (end <= start) continue;
		if (start > at) parts.push(text.slice(at, start));
		parts.push(
			<strong key={start} className="fuzzy-hit">
				{text.slice(start, end)}
			</strong>,
		);
		at = end;
	}
	parts.push(text.slice(at));
	return <>{parts}</>;
}

/**
 * The conversation's answers that a change in its working tree can alter. A commit and a file or diff at a commit
 * (`file:<hash>:path`, `diff:<mode>:<hash>:path`) stay valid.
 */
export function invalidate(sessionId: string, conversationId: number): void {
	const scope = `${sessionId}\0${conversationId}\0`;
	results.invalidate(
		(key) => key.startsWith(scope) && !/^(commit:|file:[^:]|diff:[^:]*:[^:])/.test(key.slice(scope.length)),
	);
}

export function ago(time: number): string {
	const seconds = Math.max(0, (Date.now() - time) / 1000);
	if (seconds < 3600) return `${Math.max(1, Math.floor(seconds / 60))}m`;
	if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
	if (seconds < 30 * 86400) return `${Math.floor(seconds / 86400)}d`;
	return new Date(time).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" });
}
/** `key` identifies what was requested: a refetch of the same key keeps showing the old value. */
export type Loaded<T> = { key?: string; value?: T; error?: string; loading: boolean };
export type ChangeNode = { name: string; path: string; children: ChangeNode[]; change?: WorkspaceChange };

export function size(bytes: number): string {
	return bytes < 1024
		? `${bytes} B`
		: bytes < 1024 * 1024
			? `${(bytes / 1024).toFixed(1)} KB`
			: `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** What a status letter pair means, for the change list's tooltip. */
export function describe(status: string): string {
	if (status === "??") return "untracked";
	if (status.includes("U") || status === "AA" || status === "DD") return "conflict";
	const letter = status[1] !== "." ? status[1] : status[0];
	const staged = status[0] !== "." ? "staged " : "";
	return `${staged}${{ M: "modified", A: "added", D: "deleted", R: "renamed", C: "copied", T: "type changed" }[letter ?? ""] ?? "changed"}`;
}

export function letter(status: string): string {
	return status === "??" ? "?" : ((status[1] !== "." ? status[1] : status[0]) ?? "?");
}

/** Changed paths as a directory tree; single-child directory chains merge into one row (`src/web`). */
export function changeTree(changes: readonly WorkspaceChange[]): ChangeNode[] {
	const root: ChangeNode = { name: "", path: "", children: [] };
	for (const change of changes) {
		let node = root;
		const segments = change.path.split("/");
		segments.forEach((segment, index) => {
			const path = segments.slice(0, index + 1).join("/");
			let child = node.children.find(
				(entry) => entry.name === segment && !entry.change === index < segments.length - 1,
			);
			if (!child) {
				child = { name: segment, path, children: [] };
				node.children.push(child);
			}
			if (index === segments.length - 1) child.change = change;
			node = child;
		});
	}
	const compact = (node: ChangeNode): ChangeNode => {
		let current = node;
		while (!current.change && current.children.length === 1 && !current.children[0]?.change) {
			const only = current.children[0] as ChangeNode;
			current = { ...only, name: `${current.name}/${only.name}` };
		}
		return {
			...current,
			children: current.children
				.map(compact)
				.sort((a, b) => Number(Boolean(a.change)) - Number(Boolean(b.change)) || a.name.localeCompare(b.name)),
		};
	};
	// The root itself never merges into its only child.
	return compact({ ...root, change: { path: "", status: "" } }).children;
}

export function initialView(path: string): FileView {
	const kind = filePreview(path)?.kind;
	return kind === "image" || kind === "audio" || kind === "video" || /\.(md|markdown)$/i.test(path)
		? "preview"
		: "file";
}

export function readComments(key: string): ReviewComment[] {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
		return Array.isArray(saved) ? (saved as ReviewComment[]) : [];
	} catch {
		return [];
	}
}

export function persistComments(key: string, next: ReviewComment[]) {
	if (next.length) localStorage.setItem(key, JSON.stringify(next));
	else localStorage.removeItem(key);
}
