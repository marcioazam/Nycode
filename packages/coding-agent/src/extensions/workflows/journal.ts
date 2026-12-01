/**
 * Append-only JSONL replay journal for deterministic QuickJS-WASM workflows.
 * Stored at `<agentDir>/workflows/<workflowId>.jsonl` with `0o600` permissions.
 */

import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { CodemodeOutcome } from "@nycode/codemode";

export type WorkflowJournalEntry =
	| {
			kind: "header";
			workflowId: string;
			fingerprint: string;
			startedAt: number;
			seed: number;
			scriptHash: string;
	  }
	| {
			kind: "call_result";
			seq: number;
			callId: number;
			phasePath: string;
			name: string;
			argsHash: string;
			now: number;
			outcome: CodemodeOutcome;
			costUsd: number;
	  }
	| {
			kind: "log";
			timestamp: number;
			message: string;
	  }
	| {
			kind: "status";
			timestamp: number;
			state: "running" | "paused_429" | "completed" | "failed" | "aborted";
			detail?: string;
	  };

export type WorkflowCallResultRecord = Extract<WorkflowJournalEntry, { kind: "call_result" }>;
export type WorkflowHeaderRecord = Extract<WorkflowJournalEntry, { kind: "header" }>;

/** Deterministic canonical JSON serialization for stable argument hashing. */
export function canonicalJson(value: unknown): string {
	if (value === null || typeof value !== "object") {
		return JSON.stringify(value) ?? "undefined";
	}
	if (Array.isArray(value)) {
		return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
	}
	const keys = Object.keys(value as Record<string, unknown>).sort();
	const parts = keys.map((key) => `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`);
	return `{${parts.join(",")}}`;
}

export function sha256Hex(text: string): string {
	return crypto.createHash("sha256").update(text, "utf-8").digest("hex");
}

export function workflowJournalPath(agentDir: string, workflowId: string): string {
	const safeId = workflowId.replace(/[^A-Za-z0-9._-]+/g, "_");
	if (safeId.length === 0 || safeId === "." || safeId === "..") {
		throw new Error(`Invalid workflowId: "${workflowId}"`);
	}
	return path.join(agentDir, "workflows", `${safeId}.jsonl`);
}

function callKey(callId: number, name: string, argsHash: string): string {
	return `${callId}:${name}:${argsHash}`;
}

export class WorkflowJournal {
	readonly filePath: string;
	private headerRecord: WorkflowHeaderRecord | undefined;
	private readonly resultsByKey = new Map<string, WorkflowCallResultRecord>();
	private readonly logMessages: string[] = [];
	private lastState: "running" | "paused_429" | "completed" | "failed" | "aborted" | undefined;
	private maxSeq = 0;
	private recordedCostUsd = 0;
	private recordedAgentCalls = 0;

	constructor(filePath: string) {
		this.filePath = filePath;
	}

	static open(filePath: string): WorkflowJournal {
		const journal = new WorkflowJournal(filePath);
		journal.loadExisting();
		return journal;
	}

	private loadExisting(): void {
		if (!fs.existsSync(this.filePath)) return;
		const raw = fs.readFileSync(this.filePath, "utf-8");
		for (const line of raw.split("\n")) {
			const trimmed = line.trim();
			if (trimmed.length === 0) continue;
			const parsed = JSON.parse(trimmed) as WorkflowJournalEntry;
			this.ingest(parsed);
		}
	}

	private ingest(entry: WorkflowJournalEntry): void {
		switch (entry.kind) {
			case "header":
				this.headerRecord = entry;
				break;
			case "call_result":
				this.resultsByKey.set(callKey(entry.callId, entry.name, entry.argsHash), entry);
				if (entry.seq > this.maxSeq) this.maxSeq = entry.seq;
				this.recordedCostUsd += entry.costUsd;
				if (entry.name === "__wf_agent") this.recordedAgentCalls++;
				break;
			case "log":
				this.logMessages.push(entry.message);
				break;
			case "status":
				this.lastState = entry.state;
				break;
		}
	}

	get header(): WorkflowHeaderRecord | undefined {
		return this.headerRecord;
	}

	get highestSeq(): number {
		return this.maxSeq;
	}

	get totalRecordedCostUsd(): number {
		return this.recordedCostUsd;
	}

	get totalRecordedAgentCalls(): number {
		return this.recordedAgentCalls;
	}

	get logs(): readonly string[] {
		return this.logMessages;
	}

	get status(): "running" | "paused_429" | "completed" | "failed" | "aborted" | undefined {
		return this.lastState;
	}

	verifyHeader(fingerprint: string, scriptHash: string): void {
		if (!this.headerRecord) return;
		if (this.headerRecord.scriptHash !== scriptHash) {
			throw new Error(
				`Workflow journal scriptHash mismatch: journal=${this.headerRecord.scriptHash}, current=${scriptHash}`,
			);
		}
		if (this.headerRecord.fingerprint !== fingerprint) {
			throw new Error(
				`Workflow journal VM fingerprint mismatch: journal="${this.headerRecord.fingerprint}", current="${fingerprint}"`,
			);
		}
	}

	lookup(callId: number, name: string, argsHash: string): WorkflowCallResultRecord | undefined {
		return this.resultsByKey.get(callKey(callId, name, argsHash));
	}

	append(entry: WorkflowJournalEntry): void {
		const dir = path.dirname(this.filePath);
		fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
		fs.appendFileSync(this.filePath, `${JSON.stringify(entry)}\n`, { encoding: "utf-8", mode: 0o600 });
		fs.chmodSync(this.filePath, 0o600);
		this.ingest(entry);
	}
}

export interface WorkflowSummary {
	workflowId: string;
	filePath: string;
	state: string;
	recordedAgentCalls: number;
	totalCostUsd: number;
}

export function listWorkflowJournals(agentDir: string): WorkflowSummary[] {
	const dir = path.join(agentDir, "workflows");
	if (!fs.existsSync(dir)) return [];
	const summaries: WorkflowSummary[] = [];
	for (const entry of fs.readdirSync(dir)) {
		if (!entry.endsWith(".jsonl")) continue;
		const full = path.join(dir, entry);
		try {
			const journal = WorkflowJournal.open(full);
			summaries.push({
				workflowId: journal.header?.workflowId ?? entry.slice(0, -".jsonl".length),
				filePath: full,
				state: journal.status ?? "unknown",
				recordedAgentCalls: journal.totalRecordedAgentCalls,
				totalCostUsd: journal.totalRecordedCostUsd,
			});
		} catch {
			// Skip unreadable journal files.
		}
	}
	return summaries.sort((a, b) => a.workflowId.localeCompare(b.workflowId));
}
