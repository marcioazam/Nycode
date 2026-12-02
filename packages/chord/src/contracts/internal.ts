// Contracts for Chord's layers: accepted versions, the data behind a contract handle, and the types L4 dispatches on.

export {
	type ContractShape,
	type CurrentVariants,
	contractData,
	currentVariants,
	LOCAL,
	type MethodData,
	type ShapeOf,
	takesNoArgs,
	type VariantData,
	type VariantImplementation,
	type VariantNames,
	variantNames,
	variantOrder,
	variantsAt,
} from "./contract.ts";
export { addressOfKey, keyOfAddress, kindOfKey, kindParams } from "./host-kind.ts";
export { checkName } from "./names.ts";
export type { Params, ParamsData } from "./params.ts";
export { joinKey } from "./params.ts";
export { Method } from "./schema/constructors.ts";
export { fingerprintOf, hash64, NORMAL_FORM_VERSION } from "./schema/fingerprint.ts";
export { type Snapshot, snapshotArguments } from "./schema/snapshot.ts";
export { checkAccepts } from "./versions/accepts.ts";
export { editWith } from "./versions/evolve.ts";
export type { Increment } from "./versions/history.ts";
