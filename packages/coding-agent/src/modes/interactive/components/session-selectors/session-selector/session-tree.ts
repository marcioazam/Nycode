import type { SessionInfo } from "../../../../../core/session/session-manager.ts";
import { canonicalizePath, getPathComparisonKey } from "../../../../../fs/paths.ts";

/** Comparison key for a session file path; follows symlinks and ignores case on Windows. */
export function getSessionPathKey(path: string): string {
	return getPathComparisonKey(canonicalizePath(path));
}

/** A session tree node for hierarchical display */
export interface SessionTreeNode {
	session: SessionInfo;
	children: SessionTreeNode[];
	latestActivity: number;
}

/** Flattened node for display with tree structure info */
export interface FlatSessionNode {
	session: SessionInfo;
	depth: number;
	isLast: boolean;
	/** For each ancestor level, whether there are more siblings after it */
	ancestorContinues: boolean[];
}

/**
 * Build a tree structure from sessions based on parentSessionPath.
 * Returns root nodes sorted by the latest activity in their subtree (descending).
 */
export function buildSessionTree(sessions: SessionInfo[]): SessionTreeNode[] {
	// One node per file: the same session listed twice (through a symlink, or in another case on Windows) is one row.
	const byPath = new Map<string, SessionTreeNode>();
	for (const session of sessions) {
		const key = getSessionPathKey(session.path);
		if (!byPath.has(key)) byPath.set(key, { session, children: [], latestActivity: session.modified.getTime() });
	}

	const parentOf = new Map<string, string>();
	for (const [key, node] of byPath) {
		if (!node.session.parentSessionPath) continue;
		const parentKey = getSessionPathKey(node.session.parentSessionPath);
		if (parentKey !== key && byPath.has(parentKey)) parentOf.set(key, parentKey);
	}

	// Session files that name each other as parent would leave every session of the loop without a root, hidden from
	// the list: each of them is shown as a root instead. Each node has at most one parent, so one iterative pass over
	// the parent chains finds the loop members in linear time (walking the chain anew per node is quadratic).
	const visiting = new Set<string>();
	const visited = new Set<string>();
	const inCycle = new Set<string>();
	for (const start of parentOf.keys()) {
		if (visited.has(start)) continue;
		const chain: string[] = [];
		let current: string | undefined = start;
		while (current !== undefined && !visited.has(current) && !visiting.has(current)) {
			visiting.add(current);
			chain.push(current);
			current = parentOf.get(current);
		}
		if (current !== undefined && visiting.has(current)) {
			for (const key of chain.slice(chain.indexOf(current))) inCycle.add(key);
		}
		for (const key of chain) {
			visiting.delete(key);
			visited.add(key);
		}
	}

	const roots: SessionTreeNode[] = [];
	for (const [key, node] of byPath) {
		const parentKey = parentOf.get(key);
		const parent = parentKey === undefined || inCycle.has(key) ? undefined : byPath.get(parentKey);
		if (parent) {
			parent.children.push(node);
		} else {
			roots.push(node);
		}
	}

	// Deep fork chains must not overflow the call stack: accumulate and sort iteratively.
	const postorder: SessionTreeNode[] = [];
	const pending: Array<{ node: SessionTreeNode; childrenVisited: boolean }> = [];
	for (let i = roots.length - 1; i >= 0; i--) {
		const root = roots[i];
		if (root) pending.push({ node: root, childrenVisited: false });
	}
	while (pending.length > 0) {
		const item = pending.pop();
		if (!item) break;
		if (item.childrenVisited) {
			postorder.push(item.node);
			continue;
		}
		pending.push({ node: item.node, childrenVisited: true });
		for (let i = item.node.children.length - 1; i >= 0; i--) {
			const child = item.node.children[i];
			if (child) pending.push({ node: child, childrenVisited: false });
		}
	}

	for (const node of postorder) {
		let latestActivity = node.session.modified.getTime();
		for (const child of node.children) {
			latestActivity = Math.max(latestActivity, child.latestActivity);
		}
		node.latestActivity = latestActivity;
	}

	// Sort children and roots by latest activity in each subtree (descending)
	for (const node of byPath.values()) {
		node.children.sort((a, b) => b.latestActivity - a.latestActivity);
	}
	roots.sort((a, b) => b.latestActivity - a.latestActivity);

	return roots;
}

/**
 * Flatten tree into display list with tree structure metadata.
 */
export function flattenSessionTree(roots: SessionTreeNode[]): FlatSessionNode[] {
	const result: FlatSessionNode[] = [];
	const pending: Array<{
		node: SessionTreeNode;
		depth: number;
		ancestorContinues: boolean[];
		isLast: boolean;
	}> = [];

	for (let i = roots.length - 1; i >= 0; i--) {
		const root = roots[i];
		if (root) pending.push({ node: root, depth: 0, ancestorContinues: [], isLast: i === roots.length - 1 });
	}

	while (pending.length > 0) {
		const item = pending.pop();
		if (!item) break;
		result.push({
			session: item.node.session,
			depth: item.depth,
			isLast: item.isLast,
			ancestorContinues: item.ancestorContinues,
		});
		// Only show continuation line for non-root ancestors
		const continues = item.depth > 0 ? !item.isLast : false;
		const childContinues = [...item.ancestorContinues, continues];
		for (let i = item.node.children.length - 1; i >= 0; i--) {
			const child = item.node.children[i];
			if (child) {
				pending.push({
					node: child,
					depth: item.depth + 1,
					ancestorContinues: childContinues,
					isLast: i === item.node.children.length - 1,
				});
			}
		}
	}

	return result;
}
