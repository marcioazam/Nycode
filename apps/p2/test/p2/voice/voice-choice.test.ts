// What the Voice sheet writes when a choice changes (plugins/voice/speech/choice.ts `written`): the raw choice kept while
// the service does not offer it right now, the service's defaults filled in for a choice never made, and the
// language canonicalized only against an offered engine — regression tests for the settings data loss of
// docs/audits/pente-fino-2026-11-26.md (S07R0-S001-F), where adjusting only the speed while the chosen engine was
// temporarily absent stored the fallback engine/voice permanently.

import assert from "node:assert/strict";

/** Indexed access in these fixtures is in range by construction; `must` only narrows. */
const must = <T>(value: T | undefined, what: string): T => {
	if (value === undefined) throw new Error(`missing ${what}`);
	return value;
};

import { describe, it } from "node:test";
import { resolved, written } from "../../../plugins/voice/speech/choice.ts";
import { VOICES } from "./voice-service.ts";

describe("voice choice written from the sheet", () => {
	/** The offer while supertonic is temporarily absent (the service reconfigured or restarting): kokoro only. */
	const degraded = {
		engines: [must(VOICES.engines[1], "kokoro engine")],
		default: { engine: "kokoro", voice: "kokoro-af_heart", language: "en" },
	};

	it("keeps the chosen engine and voice when only the speed changes while the service does not offer them", () => {
		const chosen = { engine: "supertonic", voice: "supertonic-F2", speed: 1, language: "de" };
		const writtenChoice = written(degraded, chosen, { speed: 1.3 });
		assert.deepEqual(writtenChoice, { ...chosen, speed: 1.3 });
		// The engine returns: the original choice is in effect again, German included.
		assert.deepEqual(resolved(VOICES, writtenChoice), { ...chosen, speed: 1.3 });
	});

	it("keeps a voice the engine no longer lists, and the whole choice when every engine is gone", () => {
		const chosen = { engine: "supertonic", voice: "supertonic-F2", speed: 1, language: "de" };
		const withoutF2 = {
			...VOICES,
			engines: [
				{
					...must(VOICES.engines[0], "supertonic engine"),
					voices: [must(must(VOICES.engines[0], "supertonic engine").voices[0], "voice")],
				},
				must(VOICES.engines[1], "kokoro engine"),
			],
		};
		const writtenChoice = written(withoutF2, chosen, { speed: 1.2 });
		assert.equal(writtenChoice.voice, "supertonic-F2");
		assert.deepEqual(resolved(VOICES, writtenChoice), { ...chosen, speed: 1.2 });
		// A service with no engines at all canonicalizes nothing.
		assert.deepEqual(written({ engines: [], default: VOICES.default }, chosen, { speed: 1.2 }), {
			...chosen,
			speed: 1.2,
		});
	});

	it("fills in the service's default when nothing was chosen yet, since the stored choice needs both ids", () => {
		const writtenChoice = written(VOICES, { engine: "", voice: "", speed: 1 }, { speed: 1.3 });
		assert.equal(writtenChoice.engine, "supertonic");
		assert.equal(writtenChoice.voice, "supertonic-F1");
		assert.equal(writtenChoice.speed, 1.3);
	});

	it("still canonicalizes a deliberate switch to an offered engine, resetting a language it does not speak", () => {
		const german = { engine: "supertonic", voice: "supertonic-F2", speed: 1, language: "de" };
		assert.deepEqual(written(VOICES, german, { engine: "kokoro", voice: "kokoro-af_heart" }), {
			engine: "kokoro",
			voice: "kokoro-af_heart",
			speed: 1,
			language: "en",
		});
		// Unchanged valid choices write back unchanged.
		assert.deepEqual(written(VOICES, german, { speed: 1.4 }), { ...german, speed: 1.4 });
	});
});
