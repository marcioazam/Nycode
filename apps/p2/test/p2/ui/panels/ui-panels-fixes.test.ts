import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../../browser.ts";

async function withPanelsFixture(mode: string, run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(900, 700);
		await browser.open(`http://127.0.0.1:${port}/?mode=${mode}`);
		await browser.loadFixture("ui/panels-fixes.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07G2R2-001: failed first save of a new environment keeps the form in new-environment mode",
	{ skip: !browserTests },
	async () => {
		await withPanelsFixture("envs", async (browser) => {
			await browser.wait(`document.querySelector(".sheet-head h2")?.textContent === "New environment"`);

			// Fill in an invalid name and valid host, then submit Save (which rejects).
			await browser.evaluate(`(() => {
				const inputs = [...document.querySelectorAll("input.input")];
				const set = (input, value) => {
					const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
					setter?.call(input, value);
					input.dispatchEvent(new Event("input", { bubbles: true }));
				};
				const nameInput = inputs.find((input) => input.placeholder === "gpu");
				const hostInput = inputs.find((input) => input.placeholder === "gpu-box");
				if (!nameInput || !hostInput) throw new Error("Missing name or host input");
				set(nameInput, "My Box");
				set(hostInput, "box.example");
			})()`);
			await browser.click('button[type="submit"]');

			// Wait for error banner from the rejected save.
			await browser.wait(`(document.querySelector(".notice.error")?.textContent ?? "").includes("lowercase")`);

			const afterFailure = await browser.evaluate<{
				title: string;
				hasNameInput: boolean;
				hasDeleteButton: boolean;
				locator: string | undefined;
			}>(`(() => {
				const title = document.querySelector(".sheet-head h2")?.textContent ?? "";
				const nameInput = [...document.querySelectorAll("input.input")].find(
					(input) => input.placeholder === "gpu",
				);
				const deleteButton = [...document.querySelectorAll("button")].find(
					(button) => button.textContent?.trim() === "Delete",
				);
				const locator = window.panelTest.locator();
				return {
					title,
					hasNameInput: Boolean(nameInput),
					hasDeleteButton: Boolean(deleteButton),
					locator,
				};
			})()`);
			assert.equal(afterFailure.title, "New environment", "title should stay New environment after failed save");
			assert.equal(afterFailure.hasNameInput, true, "Name input must remain visible to correct the invalid name");
			assert.equal(afterFailure.hasDeleteButton, false, "Delete button must not appear for an unsaved environment");
			assert.equal(afterFailure.locator, "", "route locator must remain empty after failed first save");

			// Fix the name and retry with succeeding save -> transitions cleanly to existing mode.
			await browser.evaluate(`(() => {
				window.panelTest.setFailNextSave(false);
				const nameInput = [...document.querySelectorAll("input.input")].find(
					(input) => input.placeholder === "gpu",
				);
				if (!nameInput) throw new Error("Missing name input");
				const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
				setter?.call(nameInput, "my-box");
				nameInput.dispatchEvent(new Event("input", { bubbles: true }));
			})()`);
			await browser.click('button[type="submit"]');
			await browser.wait(`document.querySelector(".sheet-head h2")?.textContent === "my-box"`);
			const afterSuccess = await browser.evaluate<{ locator: string | undefined; hasNameInput: boolean }>(`({
				locator: window.panelTest.locator(),
				hasNameInput: [...document.querySelectorAll("input.input")].some((input) => input.placeholder === "gpu"),
			})`);
			assert.equal(afterSuccess.locator, "my-box");
			assert.equal(afterSuccess.hasNameInput, false);
		});
	},
);

test(
	"S07R1-3: Discord server load errors are keyed by selection and cleared on switch and retry",
	{ skip: !browserTests },
	async () => {
		await withPanelsFixture("discord", async (browser) => {
			await browser.wait(`Boolean(document.querySelector('select[aria-label="Server"]'))`);

			const pickServer = async (guildId: string) => {
				await browser.evaluate(`(() => {
					const select = document.querySelector('select[aria-label="Server"]');
					if (!select) throw new Error("Missing Server select");
					const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
					setter?.call(select, ${JSON.stringify(guildId)});
					select.dispatchEvent(new Event("change", { bubbles: true }));
				})()`);
			};

			// Pick Server A -> fails and shows its error.
			await pickServer("gA");
			await browser.wait(
				`(document.querySelector(".notice.error")?.textContent ?? "").includes("Server A load failed")`,
			);

			// Switch to Server B -> succeeds and must clear Server A's error.
			await pickServer("gB");
			await browser.wait(
				`[...document.querySelectorAll("option")].some((option) => option.textContent?.includes("#general-b"))`,
			);
			const errorOnB = await browser.evaluate<string | null>(
				`document.querySelector(".notice.error")?.textContent ?? null`,
			);
			assert.equal(errorOnB, null, "switching to a healthy server must not display the previous server's error");

			// Switch back to Server A while its fresh fetch is pending -> stale error must not appear.
			await pickServer("gA");
			await browser.wait(`window.panelTest.gACalls() === 2`);
			const errorWhilePending = await browser.evaluate<string | null>(
				`document.querySelector(".notice.error")?.textContent ?? null`,
			);
			assert.equal(errorWhilePending, null, "stale error for Server A must not appear while fresh fetch is pending");

			// Resolve the fresh Server A fetch -> channels load and no error appears.
			await browser.evaluate(`window.panelTest.resolveSecondGA()`);
			await browser.wait(
				`[...document.querySelectorAll("option")].some((option) => option.textContent?.includes("#general-a"))`,
			);
			const errorAfterSuccess = await browser.evaluate<string | null>(
				`document.querySelector(".notice.error")?.textContent ?? null`,
			);
			assert.equal(errorAfterSuccess, null);
		});
	},
);

test(
	"S07R3-12: transient link drop preserves unsent chat-mode reply target, while disabling chat mode clears it",
	{ skip: !browserTests },
	async () => {
		await withPanelsFixture("chat-mode", async (browser) => {
			await browser.wait(`window.panelTest.snapshot().canReply === true`);

			// Set a reply target while connected in chat mode.
			await browser.evaluate(`window.panelTest.setReply(42, "Alice")`);
			await browser.wait(`document.querySelector(".composer-replying")?.textContent === "Replying to Alice"`);

			// Drop the Chord link (state -> loading while enabled retains true).
			await browser.evaluate(`window.panelTest.setLinkState("loading")`);
			await browser.evaluate(
				`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))`,
			);

			const whileOffline = await browser.evaluate<{
				banner: string | null;
				snapshot: { canReply: boolean; replyTo: { entryId: number; name: string } | undefined };
			}>(`({
				banner: document.querySelector(".composer-replying")?.textContent ?? null,
				snapshot: window.panelTest.snapshot(),
			})`);
			assert.deepEqual(
				whileOffline.snapshot.replyTo,
				{ entryId: 42, name: "Alice" },
				"reply target must survive a dropped connection while chat mode stays enabled",
			);
			assert.equal(
				whileOffline.banner,
				"Replying to Alice",
				"composer should keep showing Replying to Alice while reconnecting",
			);

			// Restore link -> reply target is still intact.
			await browser.evaluate(`window.panelTest.setLinkState("live")`);
			await browser.evaluate(`new Promise((resolve) => requestAnimationFrame(() => resolve()))`);
			const afterReconnect = await browser.evaluate<{
				canReply: boolean;
				replyTo: { entryId: number; name: string } | undefined;
			}>(`window.panelTest.snapshot()`);
			assert.deepEqual(afterReconnect.replyTo, { entryId: 42, name: "Alice" });

			// Now disable chat mode -> reply target must be cleared.
			await browser.evaluate(`window.panelTest.setEnabled(false)`);
			await browser.wait(`window.panelTest.snapshot().replyTo === undefined`);
			const afterDisable = await browser.evaluate<{
				banner: string | null;
				snapshot: { canReply: boolean; replyTo: unknown };
			}>(`({
				banner: document.querySelector(".composer-replying")?.textContent ?? null,
				snapshot: window.panelTest.snapshot(),
			})`);
			assert.equal(afterDisable.snapshot.replyTo, undefined);
			assert.equal(afterDisable.snapshot.canReply, false);
			assert.equal(afterDisable.banner, null);
		});
	},
);
