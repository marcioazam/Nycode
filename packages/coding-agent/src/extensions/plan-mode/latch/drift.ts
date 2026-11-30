/**
 * Immutable approved-plan snapshot and disk drift detection (clean-room).
 *
 * Captures `{ path, content, sha256, approvedAt }` at plan approval time and checks
 * `planFile` on disk during execution, emitting `formatPlanDriftNotice` at most once
 * per divergent SHA-256 hash.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { formatPlanDriftNotice } from "../messages.ts";

export interface ApprovedPlanSnapshot {
	readonly path: string;
	readonly content: string;
	readonly sha256: string;
	readonly approvedAt: string;
}

export type PlanDriftCheckResult =
	| { kind: "none" }
	| {
			kind: "drifted";
			currentSha256: string;
			notice: string;
			alreadyReported: boolean;
	  };

export function sha256Hex(content: string): string {
	return createHash("sha256").update(content, "utf-8").digest("hex");
}

/**
 * Create an immutable `ApprovedPlanSnapshot` from `planFile` on disk (falling back to
 * `fallbackContent` when the file has not been written yet).
 */
export function createApprovedPlanSnapshot(
	planFile: string,
	fallbackContent?: string,
	approvedAt: string = new Date().toISOString(),
): ApprovedPlanSnapshot | undefined {
	let content: string | undefined;
	if (planFile) {
		try {
			content = readFileSync(planFile, "utf-8");
		} catch {
			content = fallbackContent;
		}
	} else {
		content = fallbackContent;
	}
	if (content === undefined || content.length === 0) return undefined;
	return Object.freeze({
		path: planFile,
		content,
		sha256: sha256Hex(content),
		approvedAt,
	});
}

/** Validate and restore a persisted `ApprovedPlanSnapshot` from a session entry. */
export function restoreApprovedPlanSnapshot(raw: unknown): ApprovedPlanSnapshot | undefined {
	if (!raw || typeof raw !== "object") return undefined;
	const data = raw as Record<string, unknown>;
	if (
		typeof data.path !== "string" ||
		typeof data.content !== "string" ||
		typeof data.sha256 !== "string" ||
		typeof data.approvedAt !== "string"
	) {
		return undefined;
	}
	if (!/^[0-9a-f]{64}$/.test(data.sha256)) return undefined;
	return Object.freeze({
		path: data.path,
		content: data.content,
		sha256: data.sha256,
		approvedAt: data.approvedAt,
	});
}

export class PlanDriftTracker {
	private snapshot: ApprovedPlanSnapshot | undefined;
	private readonly reportedHashes = new Set<string>();

	getSnapshot(): ApprovedPlanSnapshot | undefined {
		return this.snapshot;
	}

	setSnapshot(snapshot: ApprovedPlanSnapshot | undefined): void {
		this.snapshot = snapshot;
		this.reportedHashes.clear();
	}

	clear(): void {
		this.snapshot = undefined;
		this.reportedHashes.clear();
	}

	/**
	 * Compare the current on-disk plan file against the immutable approved snapshot.
	 * Marks each divergent hash as reported so callers emit at most one alert per change.
	 */
	checkDiskDrift(): PlanDriftCheckResult {
		const snap = this.snapshot;
		if (!snap || !snap.path) return { kind: "none" };
		let currentContent: string;
		try {
			currentContent = readFileSync(snap.path, "utf-8");
		} catch {
			return { kind: "none" };
		}
		const currentSha256 = sha256Hex(currentContent);
		if (currentSha256 === snap.sha256) return { kind: "none" };
		const alreadyReported = this.reportedHashes.has(currentSha256);
		this.reportedHashes.add(currentSha256);
		return {
			kind: "drifted",
			currentSha256,
			notice: formatPlanDriftNotice(snap.path),
			alreadyReported,
		};
	}
}
