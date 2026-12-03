// What a decision makes of the value its `admit` returned: plugin code is bundled without type checks, so the value of
// an allow may be anything.

import { describe, expect, it } from "vitest";
import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { Decision } from "../../../../src/host/admission/admission.ts";
import type { ChordHost } from "../../../../src/host/host.ts";
import { createHost } from "../../../../src/host/index.ts";
import { constant } from "../../../../src/state/index.ts";

describe("a decision's value", () => {
	it("an allow whose value has no canonical JSON breaks the decision: settle and now return it, neither throws", async () => {
		const host = createHost({ onError: () => {} });
		await host.load([], context);
		const chord = host as ChordHost;
		const decision = new Decision({
			host: chord,
			label: "test.doc(a)",
			caller: { principal: undefined, incarnation: chord.incarnation },
			dependent: undefined,
			moved: () => {},
		});
		// A BigInt is no JSON: `JSON.stringify` throws on it.
		decision.declare(() => constant({ kind: "allow", value: 1n } as never), context);
		const broken = { kind: "broken", error: { message: expect.stringContaining("BigInt") } };
		expect(await decision.settle({ blockedBy: () => {} }, context)).toMatchObject(broken);
		expect(decision.now(context)).toMatchObject(broken);
		decision.release();
		await host.close(context);
	});
});
