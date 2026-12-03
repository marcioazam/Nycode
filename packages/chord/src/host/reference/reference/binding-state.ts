// Where a reference's binding stands (§7): waiting for its object, bound to it, waiting in the host's unbound index,
// refused, or released.

import type { Batch } from "../../../state/internal.ts";
import type { ChordObject } from "../../object/object.ts";
import type { Ended, Failed } from "../ref-state.ts";
import type { Target } from "./target.ts";

/**
 * Where a binding stands. `unbound`: waiting for its object's activation to bind it (a `self.get`); `waiting`: in the
 * host's unbound index, `place` checking it again when woken: before the publication (no `failure`: `loading`), or after
 * a check that found no fitting provider (`failed { waiting }`, `not_served` or `version`); `refused`: a broken refusal
 * (a `hostAddress` or `authorize` that threw or refused) until `ref.retry()` places it again; a released binding keeps
 * nothing but its name and its end (`ref.state`'s `ended`). `dependent` is the object whose attempt declared the
 * reference with `self.get`, `undefined` for `host.get`, `host.hold` and `ctx.get`.
 */
export type BindingState =
	| {
			readonly kind: "unbound";
			readonly batch: Batch;
			readonly dependent: ChordObject | undefined;
	  }
	| {
			readonly kind: "bound";
			readonly batch: Batch;
			readonly dependent: ChordObject | undefined;
			readonly target: Target;
	  }
	| {
			readonly kind: "waiting";
			readonly batch: Batch;
			readonly dependent: ChordObject | undefined;
			readonly failure: Failed | undefined;
			readonly place: () => void;
			/** Takes it out of the index (it ended). */
			readonly leave: () => void;
	  }
	| {
			readonly kind: "refused";
			readonly batch: Batch;
			readonly dependent: ChordObject | undefined;
			readonly failure: Failed;
			readonly bind: () => void;
	  }
	| { readonly kind: "released"; readonly state: Ended };
