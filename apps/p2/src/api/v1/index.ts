// p2's plugin API, version 1 (`@p2/app/v1`): what every facet kind may import (browser-safe). Plugins import p2 and
// Chord v2 only through this API and its per-kind modules (`/node`, `/server`, `/worker`, `/tui`, `/web`), never through
// relative paths into `src`: a plugin is built and reloaded on its own, and the API is the code its host provides.

export {
	type AcceptsTable,
	type Address,
	allow,
	bool as columnBool,
	broken,
	ChordError,
	type Contract,
	constant,
	defineDocument,
	defineJob,
	defineRegistry,
	defineTable,
	deny,
	type EventMember,
	type EventSource,
	type EventSubscription,
	eq,
	event,
	evolve,
	evolveTable,
	type GrantedName,
	type HandleOf,
	host as hostColumn,
	int as columnInt,
	isChordError,
	type JobCtx,
	type JobError,
	type JobHandle,
	json as jsonColumn,
	type KeyedHandle,
	keyed,
	keyedEntries,
	local,
	mapShared,
	max,
	method,
	type Native,
	num as columnNum,
	type Outcome,
	opt as columnOpt,
	orderedEntries,
	PluginError,
	query,
	type RefState,
	type Registry,
	type RegistryValue,
	type RowOf,
	type Run,
	type RunningEntry,
	remote,
	type SingletonHandle,
	sleep,
	str as columnStr,
	type Table,
	type TableOf,
	type TickName,
	type Tx,
	untilAborted,
	type Watchable,
	type Writable,
} from "@nycode/chord";
export {
	awaitWithContext,
	BACKGROUND_CONTEXT,
	type Context,
	withAbortSignal,
	withCancel,
	withoutAbortSignal,
} from "@nycode/chord/context";
export type { JsonValue } from "@nycode/chord/json";
export type { NativeWatchable, WatchCall, WatchHandle } from "@nycode/chord/watch";
export * from "../../runtime/access.ts";
export * from "../../runtime/chord.ts";
export * from "../../runtime/composer/composer.ts";
export * from "../../runtime/contribute.ts";
export * from "../../runtime/conversation/entries.ts";
export * from "../../runtime/conversation/entry-images.ts";
export * from "../../runtime/conversation/input.ts";
export * from "../../runtime/conversation/sender.ts";
export * from "../../runtime/conversation/shell.ts";
export * from "../../runtime/environments/location.ts";
export * from "../../runtime/files/file-index.ts";
export * from "../../runtime/files/files.ts";
export * from "../../runtime/files/references.ts";
export * from "../../runtime/harness/tool-calls.ts";
export * from "../../runtime/net/dev-protocol.ts";
export * from "../../runtime/owner/notices.ts";
export * from "../../runtime/principals.ts";
export * from "../../runtime/refs.ts";
export * from "../../runtime/schema.ts";
export * from "../../runtime/schemas.ts";
export * from "../../runtime/server/server-name.ts";
export * from "../../runtime/session/session-lock.ts";
export * from "../../runtime/session/session-worker.ts";
export * from "../../runtime/web/link-limits.ts";
