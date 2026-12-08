// Contracts for Chord's layers: accepted versions, the data behind a contract handle, and the types L4 dispatches on.

export { formNormal, orderedNormal, whereNormal } from "./cached/cache-forms.ts";

export type { FactData } from "./cached/cached.ts";

export {
	type ContractShape,
	type CurrentMembers,
	type CurrentTicks,
	contractData,
	currentMembers,
	currentVersion,
	type GivenIn,
	grantedAt,
	grantedMembers,
	grantIndexes,
	type MemberNames,
	type MembersData,
	type MembersImplementation,
	type MethodData,
	memberOrder,
	NO_GRANTS,
	type QueriesData,
	type ShapeOf,
	sortedState,
	type TickData,
	takesNoArgs,
	type VersionData,
	versionAt,
} from "./contract/contract.ts";
export { queryArguments } from "./contract/declare.ts";
export { addressOfKey, keyOfAddress, kindOfKey, kindParams } from "./host-kind.ts";
export { isMessageData } from "./message.ts";
export { checkName } from "./names.ts";
export {
	compareToEnd,
	endOf,
	keyOf,
	type OrderedData,
	type OrderedEnd,
	type RowFields,
	sameKey,
	sameOrder,
} from "./ordered.ts";
export type { Params, ParamsData } from "./params.ts";
export { joinKey } from "./params.ts";
export { Method } from "./schema/constructors.ts";
export { fingerprintOf, hash64, NORMAL_FORM_VERSION, ticksNormal } from "./schema/fingerprint.ts";
export { type Snapshot, snapshotSchema } from "./schema/snapshot.ts";
export { checkAccepts } from "./versions/accepts.ts";
export { editWith } from "./versions/evolve.ts";
export type { Increment, MembersShape, TicksShape } from "./versions/history.ts";
