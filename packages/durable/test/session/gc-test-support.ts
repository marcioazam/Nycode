// Forced garbage collection for the weak-reference tests of this directory.

import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

/** Force several major collections, yielding between them so asynchronous references can drop. */
export async function collectGarbage(): Promise<void> {
	setFlagsFromString("--expose-gc");
	const gc = runInNewContext("gc") as () => void;
	for (let round = 0; round < 5; round++) {
		await new Promise((resolve) => setTimeout(resolve, 0));
		gc();
	}
}
