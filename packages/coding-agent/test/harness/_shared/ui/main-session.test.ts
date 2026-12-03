// The main-session predicate shared by bash-main-guard (the handler) and run/tool.ts (`run wait`).
import assert from "node:assert/strict";
import { test } from "vitest";
import { isMainInteractive } from "../../../../src/extensions/_shared/ui/main-session.ts";

test("isMainInteractive: com UI e fora de subagente (a regra que o handler e o run wait usam)", () => {
	assert.equal(isMainInteractive(true, {}), true);
	assert.equal(isMainInteractive(true, { NYCODE_SUBAGENT: "0", NYCODE_SUBAGENT_DEPTH: "0" }), true);
	for (const [hasUI, env] of [
		[false, {}],
		[undefined, {}],
		[true, { NYCODE_SUBAGENT: "1" }],
		[true, { NYCODE_SUBAGENT_DEPTH: "1" }],
	] as const)
		assert.equal(isMainInteractive(hasUI, env), false, JSON.stringify([hasUI, env]));
});
