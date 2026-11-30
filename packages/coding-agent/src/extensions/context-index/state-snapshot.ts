/**
 * Deterministic post-compaction state snapshot (clean-room implementation).
 *
 * Selects journal candidates greedily by `score / bytes` with per-section exponential
 * decay (`0.7 ** k`) so every category stays represented within a strict 2048-byte
 * UTF-8 budget. Emits `<context_mode_state>...</context_mode_state>` once right
 * after `session_compact`.
 */

import { sliceBytes } from "../_shared/web/output-guard.ts";
import type { SnapshotCandidate, SnapshotEntryKind } from "./schema.ts";

export const DEFAULT_STATE_BUDGET_BYTES = 2048;
export const SECTION_DECAY = 0.7;

const OPEN_TAG = "<context_mode_state>\n";
const CLOSE_TAG = "\n</context_mode_state>";

const SECTION_ORDER: readonly SnapshotEntryKind[] = ["open_error", "edited_file", "user_goal", "recent_command"];

const SECTION_LABELS: Readonly<Record<SnapshotEntryKind, string>> = {
	open_error: "Open errors",
	edited_file: "Edited files",
	user_goal: "User goals",
	recent_command: "Recent commands",
};

export interface SnapshotSelectionResult {
	selected: SnapshotCandidate[];
	omittedCount: number;
}

export interface RenderSnapshotOptions {
	budgetBytes?: number;
	indexedHandles?: number;
}

function byteLen(text: string): number {
	return Buffer.byteLength(text, "utf-8");
}

function formatBody(
	selected: readonly SnapshotCandidate[],
	omittedCount: number,
	indexedHandles: number,
	bodyBudget: number,
): string {
	if (bodyBudget <= 0) return "";
	const byKind = new Map<SnapshotEntryKind, SnapshotCandidate[]>();
	for (const item of selected) {
		const list = byKind.get(item.kind) ?? [];
		list.push(item);
		byKind.set(item.kind, list);
	}

	const footerParts: string[] = [];
	if (omittedCount > 0) footerParts.push(`${omittedCount} more event(s) omitted`);
	if (indexedHandles > 0) footerParts.push(`${indexedHandles} indexed handle(s)`);
	const footer = footerParts.length > 0 ? `Note: ${footerParts.join("; ")}. Use context_search for full details.` : "";
	const footerCost = footer ? byteLen(footer) + 1 : 0;

	const lines: string[] = [];
	let usedBytes = 0;

	for (const kind of SECTION_ORDER) {
		const group = byKind.get(kind);
		if (!group || group.length === 0) continue;
		const header = `## ${SECTION_LABELS[kind]}`;
		const headerCost = byteLen(header) + (lines.length > 0 ? 1 : 0);
		if (usedBytes + headerCost + footerCost > bodyBudget) continue;

		const sectionLines: string[] = [];
		let sectionBytes = headerCost;
		for (const item of group) {
			const line = `- ${item.summary}`;
			const cost = byteLen(line) + 1;
			if (usedBytes + sectionBytes + cost + footerCost > bodyBudget) {
				const avail = bodyBudget - usedBytes - sectionBytes - footerCost - 5;
				if (avail > 16) {
					const clipped = `- ${sliceBytes(item.summary, avail)}...`;
					sectionLines.push(clipped);
					sectionBytes += byteLen(clipped) + 1;
				}
				break;
			}
			sectionLines.push(line);
			sectionBytes += cost;
		}
		if (sectionLines.length > 0) {
			lines.push(header, ...sectionLines);
			usedBytes += sectionBytes;
		}
	}

	if (footer && usedBytes + (lines.length > 0 ? 1 : 0) + byteLen(footer) <= bodyBudget) {
		lines.push(footer);
	}

	const body = lines.join("\n");
	return byteLen(body) <= bodyBudget ? body : sliceBytes(body, bodyBudget);
}

/**
 * Greedy `score / bytes` selection with exponential per-section decay (`0.7 ** k`).
 * Ensures diverse coverage across sections while respecting the UTF-8 byte budget.
 */
export function selectSnapshotCandidates(
	candidates: readonly SnapshotCandidate[],
	budgetBytes = DEFAULT_STATE_BUDGET_BYTES,
): SnapshotSelectionResult {
	const wrapperBytes = byteLen(OPEN_TAG) + byteLen(CLOSE_TAG);
	const footerReserve = 96;
	const usableBudget = Math.max(0, budgetBytes - wrapperBytes - footerReserve);

	const remaining = candidates.map((candidate) => ({
		...candidate,
		bytes: Math.max(1, candidate.bytes || byteLen(candidate.summary)),
	}));
	const selected: SnapshotCandidate[] = [];
	const countByKind: Record<SnapshotEntryKind, number> = {
		open_error: 0,
		edited_file: 0,
		user_goal: 0,
		recent_command: 0,
	};
	let usedBytes = 0;

	while (remaining.length > 0) {
		let bestIdx = -1;
		let bestRatio = -1;

		for (let i = 0; i < remaining.length; i++) {
			const candidate = remaining[i];
			const kindCount = countByKind[candidate.kind];
			const headerOverhead = kindCount === 0 ? byteLen(`## ${SECTION_LABELS[candidate.kind]}\n`) : 0;
			const entryCost = headerOverhead + byteLen(`- ${candidate.summary}\n`);
			if (usedBytes + entryCost > usableBudget) continue;

			const decayedScore = candidate.score * SECTION_DECAY ** kindCount;
			const ratio = decayedScore / Math.max(1, candidate.bytes);
			if (ratio > bestRatio || (ratio === bestRatio && bestIdx >= 0 && candidate.seq > remaining[bestIdx].seq)) {
				bestRatio = ratio;
				bestIdx = i;
			}
		}

		if (bestIdx < 0) break;
		const [chosen] = remaining.splice(bestIdx, 1);
		const kindCount = countByKind[chosen.kind];
		const headerOverhead = kindCount === 0 ? byteLen(`## ${SECTION_LABELS[chosen.kind]}\n`) : 0;
		usedBytes += headerOverhead + byteLen(`- ${chosen.summary}\n`);
		countByKind[chosen.kind] = kindCount + 1;
		selected.push(chosen);
	}

	selected.sort((a, b) => a.seq - b.seq);
	return { selected, omittedCount: candidates.length - selected.length };
}

/** Render the inner body for `addPromptSection(event, "context_mode_state", body)`, keeping wrapped output `<= budgetBytes`. */
export function renderStateSnapshotBody(
	candidates: readonly SnapshotCandidate[],
	options: RenderSnapshotOptions = {},
): string {
	const budgetBytes = Math.max(
		byteLen(OPEN_TAG) + byteLen(CLOSE_TAG),
		options.budgetBytes ?? DEFAULT_STATE_BUDGET_BYTES,
	);
	const bodyBudget = Math.max(0, budgetBytes - byteLen(OPEN_TAG) - byteLen(CLOSE_TAG));
	const { selected, omittedCount } = selectSnapshotCandidates(candidates, budgetBytes);
	return formatBody(selected, omittedCount, options.indexedHandles ?? 0, bodyBudget);
}

/** Render the full `<context_mode_state>...</context_mode_state>` block strictly `<= budgetBytes` UTF-8 bytes. */
export function renderStateSnapshot(
	candidates: readonly SnapshotCandidate[],
	options: RenderSnapshotOptions = {},
): string {
	const budgetBytes = options.budgetBytes ?? DEFAULT_STATE_BUDGET_BYTES;
	const wrapperBytes = byteLen(OPEN_TAG) + byteLen(CLOSE_TAG);
	if (budgetBytes < wrapperBytes) {
		return sliceBytes(`<context_mode_state></context_mode_state>`, budgetBytes);
	}
	const body = renderStateSnapshotBody(candidates, options);
	const rendered = `${OPEN_TAG}${body}${CLOSE_TAG}`;
	if (byteLen(rendered) <= budgetBytes) return rendered;
	const trimmedBody = sliceBytes(body, Math.max(0, budgetBytes - wrapperBytes));
	return `${OPEN_TAG}${trimmedBody}${CLOSE_TAG}`;
}
