// The Node SQLite driver (`@nycode/chord/sqlite/node`): one `DatabaseSync` connection behind a serial operation queue,
// with remote-mount pragma selection, incremental auto-vacuum on new databases, and corruption quarantine on open.

import {
	chmodSync,
	closeSync,
	copyFileSync,
	existsSync,
	openSync,
	readSync,
	renameSync,
	rmSync,
	statfsSync,
	statSync,
} from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { StatementSync } from "node:sqlite";
import { DatabaseSync } from "node:sqlite";
import type { SqliteDatabase, SqliteExecutor, SqliteValue } from "./database.ts";

/** Node SQLite connection settings for a database file. */
export type NodeSqliteDatabaseOptions = {
	/**
	 * `read-only` opens an existing file for reads (another process may write it): no directory is made, nothing is
	 * configured or checkpointed, and transactions are deferred (`BEGIN`), reading one snapshot. `read-write` by default.
	 */
	readonly mode?: NodeSqliteMode;
	/** SQLite WAL auto-checkpoint threshold. SQLite and this adapter default to 1,000 pages; 0 disables it. */
	readonly walAutoCheckpointPages?: number;
	/** Time SQLite waits for a competing file lock. SQLite defaults to 0; this adapter defaults to 5,000 ms. */
	readonly busyTimeoutMs?: number;
};

/** How a connection opens its file. */
export type NodeSqliteMode = "read-write" | "read-only";

type MountKind = "local" | "remote";

type ExistingFile = { readonly kind: "empty" } | { readonly kind: "existing"; readonly mode: number };

type IntegrityStatus = "healthy" | "corrupt";

type TransactionScope = { active: boolean };

const DEFAULT_WAL_AUTO_CHECKPOINT_PAGES = 1_000;
const DEFAULT_BUSY_TIMEOUT_MS = 5_000;

/** Open and configure a Node-backed SQLite database facade. */
export async function openNodeSqliteDatabase(
	path: string,
	options: NodeSqliteDatabaseOptions = {},
): Promise<NodeSqliteDatabase> {
	const checkpointPages = options.walAutoCheckpointPages ?? DEFAULT_WAL_AUTO_CHECKPOINT_PAGES;
	const timeout = options.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS;
	if (options.mode === "read-only") {
		return new NodeSqliteDatabase(new DatabaseSync(path, { timeout, readOnly: true }), "read-only");
	}
	if (path === ":memory:") {
		const database = new DatabaseSync(":memory:", { timeout });
		try {
			configureDatabase(database, "local", checkpointPages);
			return new NodeSqliteDatabase(database);
		} catch (error) {
			safeClose(database);
			throw error;
		}
	}
	await mkdir(dirname(path), { recursive: true });
	const mount = detectMountKind(dirname(path));
	return new NodeSqliteDatabase(openWritableFileDatabase(path, timeout, mount, checkpointPages));
}

/** How many prepared statements one connection keeps. */
const STATEMENT_CACHE_LIMIT = 256;

/**
 * Executes SQL on one connection. Prepared statements are cached per connection by SQL text, so the
 * database and its transaction handles share them across transactions. The cache keeps the
 * `STATEMENT_CACHE_LIMIT` most recently used statements, so callers generating SQL of unbounded shapes
 * cannot grow it without bound.
 */
abstract class NodeSqliteExecutor implements SqliteExecutor {
	protected readonly database: DatabaseSync;
	protected readonly statements: Map<string, StatementSync>;

	constructor(database: DatabaseSync, statements: Map<string, StatementSync>) {
		this.database = database;
		this.statements = statements;
	}

	exec(sql: string): Promise<void> {
		return this.runOperation(() => {
			this.database.exec(sql);
		});
	}

	run(sql: string, ...params: SqliteValue[]): Promise<void> {
		return this.runOperation(() => {
			this.statement(sql).run(...params);
		});
	}

	runCounted(sql: string, ...params: SqliteValue[]): Promise<number> {
		return this.runOperation(() => Number(this.statement(sql).run(...params).changes));
	}

	get<T extends object>(sql: string, ...params: SqliteValue[]): Promise<T | undefined> {
		return this.runOperation(() => this.statement(sql).get(...params) as T | undefined);
	}

	all<T extends object>(sql: string, ...params: SqliteValue[]): Promise<T[]> {
		return this.runOperation(() => this.statement(sql).all(...params) as T[]);
	}

	protected abstract runOperation<T>(operation: () => T): Promise<T>;

	private statement(sql: string): StatementSync {
		const statements = this.statements;
		let statement = statements.get(sql);
		if (statement !== undefined) {
			// Recency matters only once evictions come near: a small cache keeps one lookup per statement.
			if (statements.size > STATEMENT_CACHE_LIMIT / 2) {
				statements.delete(sql);
				statements.set(sql, statement);
			}
			return statement;
		}
		statement = this.database.prepare(sql);
		statements.set(sql, statement);
		// A Map iterates in insertion order: its first key is the least recently used statement.
		if (statements.size > STATEMENT_CACHE_LIMIT) statements.delete(statements.keys().next().value!);
		return statement;
	}
}

/** `SqliteDatabase` adapter backed by Node's built-in `node:sqlite`. */
export class NodeSqliteDatabase extends NodeSqliteExecutor implements SqliteDatabase {
	private readonly access = new SerialOperationQueue();
	private readonly mode: NodeSqliteMode;
	private closed = false;

	constructor(database: DatabaseSync, mode: NodeSqliteMode = "read-write") {
		super(database, new Map());
		this.mode = mode;
	}

	transaction<T>(callback: (transaction: SqliteExecutor) => Promise<T>): Promise<T> {
		return this.access.runAsync(async () => {
			// A writer takes the write lock at once; a read-only connection cannot, and reads one snapshot.
			this.database.exec(this.mode === "read-only" ? "BEGIN" : "BEGIN IMMEDIATE");
			const scope = { active: true };
			try {
				const result = await callback(new NodeSqliteTransaction(this.database, this.statements, scope));
				scope.active = false;
				this.database.exec("COMMIT");
				return result;
			} catch (error) {
				scope.active = false;
				try {
					this.database.exec("ROLLBACK");
				} catch (rollbackError) {
					throw new AggregateError([error, rollbackError], "SQLite transaction failed and rollback failed");
				}
				throw error;
			}
		});
	}

	close(): Promise<void> {
		return this.access.run(() => {
			if (this.closed) return;
			this.closed = true;
			this.statements.clear();
			try {
				if (this.mode === "read-write") this.database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
			} finally {
				this.database.close();
			}
		});
	}

	protected runOperation<T>(operation: () => T): Promise<T> {
		return this.access.run(operation);
	}
}

class NodeSqliteTransaction extends NodeSqliteExecutor {
	private readonly scope: TransactionScope;

	constructor(database: DatabaseSync, statements: Map<string, StatementSync>, scope: TransactionScope) {
		super(database, statements);
		this.scope = scope;
	}

	protected async runOperation<T>(operation: () => T): Promise<T> {
		if (!this.scope.active) throw new Error("SQLite transaction handle is no longer active");
		return operation();
	}
}

const ignore = (): void => {};

/**
 * Runs operations in call order. An operation starts immediately when nothing is running or waiting;
 * otherwise it waits for everything before it. An asynchronous operation holds the queue until it settles.
 */
class SerialOperationQueue {
	private tail: Promise<void> = Promise.resolve();
	private pending = 0;

	run<T>(operation: () => T): Promise<T> {
		if (this.pending > 0) return this.enqueue(operation);
		try {
			return Promise.resolve(operation());
		} catch (error) {
			return Promise.reject(error);
		}
	}

	runAsync<T>(operation: () => Promise<T>): Promise<T> {
		if (this.pending > 0) return this.enqueue(operation);
		this.pending++;
		// Publish the barrier before the operation starts, so calls it makes synchronously wait behind it.
		const { promise: barrier, resolve: releaseBarrier } = Promise.withResolvers<void>();
		this.tail = barrier;
		let started: Promise<T>;
		try {
			started = operation();
		} catch (error) {
			started = Promise.reject(error);
		}
		return started.finally(() => {
			this.pending--;
			releaseBarrier();
		});
	}

	private enqueue<T>(operation: () => T | Promise<T>): Promise<T> {
		this.pending++;
		return this.release(this.tail.then(operation));
	}

	private release<T>(operation: Promise<T>): Promise<T> {
		const settled = operation.finally(() => {
			this.pending--;
		});
		this.tail = settled.then(ignore, ignore);
		return settled;
	}
}

/** Linux `statfs` magic numbers of remote or shared mounts where SQLite's WAL shared-memory index is unsafe. */
const UNRELIABLE_FILE_SYSTEMS = new Set([
	0x6969, // NFS
	0x517b, // SMB
	0xff534d42, // CIFS
	0xfe534d42, // SMB2
	0x65735546, // FUSE (sshfs, Android shared storage)
	0x01021997, // 9P (WSL2 Windows drives)
	0x0bd00bd0, // Lustre
	0x47504653, // GPFS
	0x00c36400, // Ceph
	0x5346414f, // OpenAFS
	0x6b414653, // kAFS
	0x5dca2df5, // sdcardfs
]);

function detectMountKind(directory: string): MountKind {
	if (process.platform !== "linux" && process.platform !== "android") return "local";
	try {
		return UNRELIABLE_FILE_SYSTEMS.has(statfsSync(directory).type) ? "remote" : "local";
	} catch {
		return "local";
	}
}

function openWritableFileDatabase(
	path: string,
	timeout: number,
	mount: MountKind,
	checkpointPages: number,
): DatabaseSync {
	const existing = inspectDatabaseFile(path);
	if (existing.kind === "existing") {
		let database: DatabaseSync | undefined;
		if (hasSqliteHeader(path)) {
			try {
				database = new DatabaseSync(path, { timeout });
				if (checkDatabaseIntegrity(database) === "healthy") {
					configureDatabase(database, mount, checkpointPages);
					return database;
				}
			} catch (error) {
				if (!isSqliteCorruptionError(error)) {
					safeClose(database);
					throw error;
				}
			}
		}
		quarantineCorruptDatabase(path, database);
	}
	const database = new DatabaseSync(path, { timeout });
	try {
		if (existing.kind === "existing") restoreFileMode(path, existing.mode);
		configureDatabase(database, mount, checkpointPages);
		return database;
	} catch (error) {
		safeClose(database);
		throw error;
	}
}

const SQLITE_HEADER_MAGIC = Buffer.from("SQLite format 3\0", "utf8");
const SQLITE_MIN_HEADER_BYTES = 100;

function hasSqliteHeader(path: string): boolean {
	// Trust boundary: check the 100-byte SQLite file header before `DatabaseSync` touches `-wal` or `-shm`.
	let fd: number | undefined;
	try {
		fd = openSync(path, "r");
		const header = Buffer.allocUnsafe(SQLITE_MIN_HEADER_BYTES);
		const bytesRead = readSync(fd, header, 0, SQLITE_MIN_HEADER_BYTES, 0);
		return (
			bytesRead === SQLITE_MIN_HEADER_BYTES &&
			header.subarray(0, SQLITE_HEADER_MAGIC.length).equals(SQLITE_HEADER_MAGIC)
		);
	} catch {
		return false;
	} finally {
		if (fd !== undefined) closeSync(fd);
	}
}

function inspectDatabaseFile(path: string): ExistingFile {
	try {
		// Trust boundary: the file on disk may be absent, empty, or left behind by a crash.
		const stats = statSync(path);
		return stats.size > 0 ? { kind: "existing", mode: stats.mode & 0o777 } : { kind: "empty" };
	} catch (error) {
		if (isMissingFileError(error)) return { kind: "empty" };
		throw error;
	}
}

function checkDatabaseIntegrity(database: DatabaseSync): IntegrityStatus {
	// Trust boundary: `quick_check(1)` stops at the first B-tree or freelist error on a damaged file.
	const rows = database.prepare("PRAGMA quick_check(1)").all() as { readonly quick_check?: unknown }[];
	return rows.length === 1 && rows[0]?.quick_check === "ok" ? "healthy" : "corrupt";
}

function configureDatabase(database: DatabaseSync, mount: MountKind, checkpointPages: number): void {
	const pages = database.prepare("PRAGMA page_count").get() as { readonly page_count?: number } | undefined;
	// Setting WAL writes page 1 on an empty file, after which SQLite ignores `auto_vacuum = INCREMENTAL`.
	if ((pages?.page_count ?? 0) === 0) database.exec("PRAGMA auto_vacuum = INCREMENTAL");
	switch (mount) {
		case "remote":
			database.exec("PRAGMA journal_mode = DELETE");
			database.exec("PRAGMA synchronous = EXTRA");
			return;
		case "local":
			database.exec("PRAGMA journal_mode = WAL");
			database.exec("PRAGMA synchronous = NORMAL");
			database.exec(`PRAGMA wal_autocheckpoint = ${checkpointPages}`);
			return;
	}
}

const SQLITE_CORRUPT = 11;
const SQLITE_NOTADB = 26;

function isSqliteCorruptionError(error: unknown): boolean {
	// Trust boundary: `node:sqlite` surfaces SQLite primary/extended result codes via `errcode` or `code`.
	if (!(error instanceof Error)) return false;
	if ("errcode" in error && typeof error.errcode === "number") {
		const primary = error.errcode & 0xff;
		if (primary === SQLITE_CORRUPT || primary === SQLITE_NOTADB) return true;
	}
	return "code" in error && (error.code === "SQLITE_CORRUPT" || error.code === "SQLITE_NOTADB");
}

function quarantineCorruptDatabase(path: string, database: DatabaseSync | undefined): void {
	const target = nextQuarantinePath(path);
	// `sqlite3_close` unlinks `-wal` and `-shm` on non-WAL or clean closes, so snapshot sidecars before closing.
	for (const suffix of ["-wal", "-shm"]) {
		const sidecar = `${path}${suffix}`;
		if (existsSync(sidecar)) copyFileSync(sidecar, `${target}${suffix}`);
	}
	safeClose(database);
	try {
		renameSync(path, target);
	} catch (error) {
		if (!isMissingFileError(error)) throw error;
	}
	for (const suffix of ["-wal", "-shm"]) rmSync(`${path}${suffix}`, { force: true });
}

function nextQuarantinePath(path: string): string {
	const base = `${path}.corrupt.${Date.now()}`;
	if (!existsSync(base)) return base;
	for (let index = 1; ; index++) {
		const candidate = `${base}-${index}`;
		if (!existsSync(candidate)) return candidate;
	}
}

function restoreFileMode(path: string, mode: number): void {
	try {
		chmodSync(path, mode);
	} catch {
		// Platforms without POSIX permissions keep their default file mode.
	}
}

function isMissingFileError(error: unknown): boolean {
	// Trust boundary: Node filesystem errors carry `code`.
	return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function safeClose(database: DatabaseSync | undefined): void {
	if (database === undefined) return;
	try {
		database.close();
	} catch {
		// Preserve the primary open or configuration error.
	}
}
