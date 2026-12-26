// The words of the verification reminder (H-N1', ADR-0061); when it comes is in index.test.ts.
import { strict as assert } from "node:assert";
import { describe, it } from "vitest";
import { VERIFY_REMINDER } from "../../../src/extensions/completion-gate/index.ts";

describe("verification reminder text", () => {
	it("asks to check the result with the input of the task, not with what the run's own scripts make of it", () => {
		assert.ok(
			VERIFY_REMINDER.includes(
				"not by re-reading your own code. Give it the input exactly as the task has it, without any step that only " +
					"your own scripts do (cleaning, conversion, settings): whoever uses the result will not do that step. ",
			),
		);
	});

	it("ends the reminder text with the OK offer, byte for byte", () => {
		assert.ok(
			VERIFY_REMINDER.endsWith(
				"This does not override a safety decision you made. Then finish: if your previous answer still holds as " +
					"written, reply with only `OK` and it is delivered unchanged; otherwise give your final answer in full.",
			),
		);
	});
});
