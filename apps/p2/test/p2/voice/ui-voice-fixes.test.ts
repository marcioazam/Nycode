// Regression tests for voice mode state synchronization in the browser:
// - S07R0-004: failed microphone start must not enable VoiceMode; error state with VoiceMode on must offer an off
//   path; a tap while VoiceMode is still loading must not be lost once VoiceMode becomes live.
// - S07R0-005: voice choices made outside a conversation (on Home) must be persisted into a new conversation's
//   VoiceMode.voice when the owner enables voice mode, so the prompt language and guests match the room.

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, describe, it, test } from "node:test";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import { VoiceMode } from "../../../plugins/voice/contract.ts";
import { voicePrompt } from "../../../plugins/voice/worker.ts";
import { Browser, browserTests } from "../browser.ts";
import { type Fixture, holdWith, poll, startFixture, until } from "../helpers.ts";
import { fakeSpeechService } from "./voice-service.ts";

describe("voice mode synchronization fixes (S07R0-004, S07R0-005)", { skip: !browserTests }, () => {
	let fixture: Fixture;
	let browser: Browser;
	let speech: Awaited<ReturnType<typeof fakeSpeechService>>;

	before(async () => {
		fixture = await startFixture({ web: true });
		speech = await fakeSpeechService("token");
		writeFileSync(join(fixture.dataDir, "voice.json"), JSON.stringify({ url: speech.url, token: "token" }));
		browser = await Browser.start([
			"--use-fake-ui-for-media-stream",
			"--use-fake-device-for-media-stream",
			"--autoplay-policy=no-user-gesture-required",
		]);
		await browser.signIn(fixture.owner);
	});

	after(async () => {
		await browser?.close();
		speech?.close();
		await fixture?.close();
	});

	it("S07R0-004: denied microphone permission keeps VoiceMode.enabled false and error state with durable mode on can switch it off", async () => {
		const owner = fixture.browser();
		const session = await (await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER)).create(
			{ cwd: fixture.workspace },
			BACKGROUND_CONTEXT,
		);
		const input = { session: session.id, conversation: 1 };
		const mode = await holdWith(owner, VoiceMode, input, "choose");

		await browser.open(`http://127.0.0.1:${fixture.server.port}/s/${session.id}`);
		await browser.wait('document.querySelector(".voice-chip")');
		// Deny microphone access in this page.
		await browser.evaluate(`(() => {
			navigator.mediaDevices.getUserMedia = async () => {
				throw new DOMException("Permission denied", "NotAllowedError");
			};
			return true;
		})()`);

		await browser.click(".voice-chip");
		await browser.wait('document.querySelector(".voice-error-dot")');
		// Give any erroneous async RPC a chance to settle.
		await new Promise((resolve) => setTimeout(resolve, 300));
		assert.equal(mode.enabled.value, false, "failed microphone start must not enable VoiceMode");

		// If the durable switch was already enabled (e.g. from another tab or before reload), a failed start in the
		// error state must offer a real off transition on the next tap instead of retrying forever.
		await mode.set({ enabled: true }, BACKGROUND_CONTEXT);
		await until(mode.enabled, (enabled) => enabled);
		await browser.wait(
			'document.querySelector(".voice-chip")?.getAttribute("aria-label")?.includes("Turn voice mode off")',
		);
		await browser.click(".voice-chip");
		await until(mode.enabled, (enabled) => !enabled);
		await browser.wait('!document.querySelector(".voice-error-dot")');

		mode.release();
	});

	it("S07R0-005: voice choice made on Home is persisted into VoiceMode.voice when starting voice mode in a new conversation", async () => {
		// Choose supertonic-F2 and German (de) outside any conversation (/new).
		await browser.metrics(1280, 900);
		await browser.open(`http://127.0.0.1:${fixture.server.port}/new`);
		await browser.wait('document.querySelector(".drawer-foot .settings-open")');
		await browser.click(".drawer-foot .settings-open");
		await browser.wait(
			'[...document.querySelectorAll(".settings-nav-item")].some((el) => el.textContent === "Voice")',
		);
		await browser.evaluate(
			'[...document.querySelectorAll(".settings-nav-item")].find((el) => el.textContent === "Voice")?.click()',
		);
		await browser.wait('document.querySelector(".voice-sheet .voice-language")');
		assert.equal(
			await browser.evaluate<boolean>(
				'Boolean(document.querySelector(".voice-state")?.textContent?.includes("Choices apply to new conversations"))',
			),
			true,
		);
		// Pick F2 voice and German language.
		await browser.evaluate(`(() => {
			const row = [...document.querySelectorAll(".voice-list .model-row")].find((el) =>
				el.textContent?.includes("supertonic-F2"),
			);
			row?.click();
			return Boolean(row);
		})()`);
		await browser.evaluate(`(() => {
			const select = document.querySelector(".voice-language");
			if (!select) return false;
			const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
			setter?.call(select, "de");
			select.dispatchEvent(new Event("change", { bubbles: true }));
			return true;
		})()`);
		await browser.wait('document.querySelector(".voice-language")?.value === "de"');

		// Open a brand new conversation whose VoiceMode.voice is null, and start voice mode.
		const owner = fixture.browser();
		const session = await (await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER)).create(
			{ cwd: fixture.workspace },
			BACKGROUND_CONTEXT,
		);
		const input = { session: session.id, conversation: 1 };
		const mode = await holdWith(owner, VoiceMode, input, "choose");
		assert.equal(mode.voice.value, null);

		await browser.open(`http://127.0.0.1:${fixture.server.port}/s/${session.id}`);
		await browser.click(".voice-chip");
		await browser.wait('document.querySelector(".voice-orb")');
		await until(mode.enabled, (enabled) => enabled);
		const persisted = await until(mode.voice, (voice) => voice !== null);
		assert.equal(persisted?.engine, "supertonic");
		assert.equal(persisted?.voice, "supertonic-F2");
		assert.equal(persisted?.language, "de");
		assert.ok(voicePrompt(persisted?.language).includes("Speak German"));

		// The speech room must also receive the German config matching the persisted conversation voice.
		await poll(
			() =>
				speech.commands.some(
					({ command }) =>
						command.type === "config" && command.voice === "supertonic-F2" && command.language === "de",
				),
			"room config with German voice",
		);

		// Clean up voice mode so no mic stays active.
		await browser.click(".voice-chip");
		await until(mode.enabled, (enabled) => !enabled);
		mode.release();
	});
});

test(
	"S07R0-004: tapping voice mode before VoiceMode is live flushes enable once VoiceMode becomes live",
	{ skip: !browserTests },
	async () => {
		const server = createServer((_request, response) => {
			response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
			response.end("<!doctype html><html><body></body></html>");
		});
		await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
		const { port } = server.address() as AddressInfo;
		const browser = await Browser.start([
			"--use-fake-ui-for-media-stream",
			"--use-fake-device-for-media-stream",
			"--autoplay-policy=no-user-gesture-required",
		]);
		try {
			await browser.open(`http://127.0.0.1:${port}/s/s-delay`);
			await browser.loadFixture("panels/voice-fixes.ts");
			await browser.wait('document.querySelector(".voice-chip")');
			// VoiceMode is still loading; tap the microphone now.
			await browser.click(".voice-chip");
			await browser.wait('document.querySelector(".voice-orb")');
			assert.deepEqual(await browser.evaluate<boolean[]>("window.voiceFix.setCalls"), []);

			// Now VoiceMode finishes loading and becomes live: the queued enable must flush automatically.
			await browser.evaluate("window.voiceFix.makeModeLive()");
			await browser.wait("window.voiceFix.setCalls.length === 1");
			assert.deepEqual(await browser.evaluate<boolean[]>("window.voiceFix.setCalls"), [true]);
		} finally {
			await browser.close();
			server.close();
		}
	},
);
