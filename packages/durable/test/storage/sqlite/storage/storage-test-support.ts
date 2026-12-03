// Storages (removed after each test), fixtures and readers shared by the SqliteStorage tests of this directory.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Context } from "@nycode/chord/context";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import type { JsonValue } from "@nycode/chord/json";
import { afterEach } from "vitest";
import { idFromNumber } from "../../../../src/ids.ts";
import type { SqliteStorage } from "../../../../src/storage/sqlite/index.ts";
import { type NodeSqliteStorageOptions, openNodeSqliteStorage } from "../../../../src/storage/sqlite/node.ts";
import { commitWrites } from "../../../../src/testing/storage/commit-writes.ts";
import type {
	CommitResult,
	ConversationId,
	DocumentId,
	EntryId,
	EntryRecord,
	Id,
	Seq,
	Storage,
	StorageWrite,
	TaskId,
	TaskRecord,
} from "../../../../src/types.ts";
import { ROOT_CONVERSATION_ID } from "../../../../src/types.ts";

export const context = BACKGROUND_CONTEXT;
export const openStorages = new Set<SqliteStorage>();
export const tempDirectories = new Set<string>();

afterEach(async () => {
	for (const storage of openStorages) await storage.close(context);
	openStorages.clear();
	for (const directory of tempDirectories) await rm(directory, { recursive: true, force: true });
	tempDirectories.clear();
});

export async function createSqliteStorage(options: { readonly walAutoCheckpointPages?: number } = {}) {
	const directory = await mkdtemp(join(tmpdir(), "nycode-durable-sqlite-"));
	tempDirectories.add(directory);
	const path = join(directory, "storage.sqlite");
	const storage = await openNodeSqliteStorage(path, options);
	openStorages.add(storage);
	return { storage, path };
}

export class ReopeningStorage implements Storage {
	private current: SqliteStorage;
	private readonly path: string;
	private readonly options: NodeSqliteStorageOptions;
	private closed = false;

	constructor(current: SqliteStorage, path: string, options: NodeSqliteStorageOptions = {}) {
		this.current = current;
		this.path = path;
		this.options = options;
	}

	async commit(
		batches: readonly (readonly StorageWrite[])[],
		receive: (index: number, seq: Seq) => void,
		commitContext: Context,
	): Promise<CommitResult> {
		if (this.closed) return this.current.commit(batches, receive, commitContext);
		try {
			return await this.current.commit(batches, receive, commitContext);
		} finally {
			await this.current.close(context);
			this.current = await openNodeSqliteStorage(this.path, this.options);
		}
	}

	mintId<I extends Id<string>>(): Promise<I> {
		return this.current.mintId<I>();
	}
	conversation: Storage["conversation"] = (id, readContext) => this.current.conversation(id, readContext);
	scanConversations: Storage["scanConversations"] = (query, limit, cursor, readContext) =>
		this.current.scanConversations(query, limit, cursor, readContext);
	entry(id: EntryId, readContext: Context): ReturnType<Storage["entry"]>;
	entry(conversationId: ConversationId, id: EntryId, readContext: Context): ReturnType<Storage["entry"]>;
	entry(idOrConversationId: EntryId | ConversationId, idOrContext: EntryId | Context, readContext?: Context) {
		if (readContext === undefined) {
			return this.current.entry(idFromNumber<EntryId>(idOrConversationId), idOrContext as Context);
		}
		if (typeof idOrContext !== "number") throw new TypeError("Storage.entry() requires an entry ID");
		return this.current.entry(
			idFromNumber<ConversationId>(idOrConversationId),
			idFromNumber<EntryId>(idOrContext),
			readContext,
		);
	}
	findLatestHeadMarker: Storage["findLatestHeadMarker"] = (conversationId, at, readContext) =>
		this.current.findLatestHeadMarker(conversationId, at, readContext);
	scanEntries: Storage["scanEntries"] = (query, limit, cursor, readContext) =>
		this.current.scanEntries(query, limit, cursor, readContext);
	task: Storage["task"] = (id, readContext) => this.current.task(id, readContext);
	scanTasks: Storage["scanTasks"] = (query, limit, cursor, readContext) =>
		this.current.scanTasks(query, limit, cursor, readContext);
	submission: Storage["submission"] = (id, readContext) => this.current.submission(id, readContext);
	scanSubmissions: Storage["scanSubmissions"] = (query, limit, cursor, readContext) =>
		this.current.scanSubmissions(query, limit, cursor, readContext);
	submissionByRequest: Storage["submissionByRequest"] = (conversationId, requestId, readContext) =>
		this.current.submissionByRequest(conversationId, requestId, readContext);
	findDocument: Storage["findDocument"] = (address, at, readContext) =>
		this.current.findDocument(address, at, readContext);
	document: Storage["document"] = (id, at, readContext) => this.current.document(id, at, readContext);
	scanDocuments: Storage["scanDocuments"] = (query, limit, cursor, readContext) =>
		this.current.scanDocuments(query, limit, cursor, readContext);

	async close(closeContext: Parameters<Storage["close"]>[0]): Promise<void> {
		if (this.closed) return;
		this.closed = true;
		await this.current.close(closeContext);
	}
}

export function entry(id: EntryId, conversationId: ConversationId, data?: JsonValue): EntryRecord {
	return { id, conversationId, kind: "message", ...(data === undefined ? {} : { data }) };
}

export async function createRoot(storage: Storage): Promise<Seq> {
	return commitWrites(storage, [{ type: "conversation", value: { id: ROOT_CONVERSATION_ID } }], context);
}

export function pendingTask(id: TaskId<JsonValue>): TaskRecord<JsonValue, JsonValue, JsonValue> {
	return {
		id,
		conversationId: ROOT_CONVERSATION_ID,
		kind: "test.task",
		version: 1,
		input: null,
		state: { status: "pending", checkpoint: { phase: "ready" } },
		background: false,
		abortRequested: false,
	};
}

export function scalar(db: DatabaseSync, sql: string): number {
	const row = db.prepare(sql).get() as { readonly value: number };
	return row.value;
}

export function revisionCount(path: string, documentId: DocumentId): number {
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		const row = db
			.prepare("SELECT count(*) AS count FROM document_revisions WHERE document_id = ?")
			.get(documentId) as { readonly count: number };
		return row.count;
	} finally {
		db.close();
	}
}
