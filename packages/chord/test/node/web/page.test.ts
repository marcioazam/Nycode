// Tests of a page (slice 11 §2, §4b) in a real browser (Chromium; skipped without one): `startPage` loads the plugins
// of the combined file, keeps its link, applies a plugin edit in place keeping a component's state, writes the active
// theme as CSS variables following the colour scheme (none with `themes: false`), the user's theme pick made before the
// page starts at once, and reloads when the server's base bundle changed.

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { StoredSpan } from "@nycode/telemetry";
import { renderTrace } from "@nycode/telemetry/render";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BACKGROUND_CONTEXT as context } from "../../../src/context/index.ts";
import { hostKind } from "../../../src/contracts/index.ts";
import { createHost, defineFacet } from "../../../src/host/index.ts";
import { ThemeChoice } from "../../../src/index.ts";
import { type WebSocketLike, webSocketLink } from "../../../src/link/index.ts";
import { openNodeSqliteDatabase } from "../../../src/sqlite/node.ts";
import { PageTelemetry, TelemetryRecorder } from "../../../src/telemetry-ingest/index.ts";
import { createSqliteTelemetry } from "../../../src/telemetry-sqlite/index.ts";
import { startPage } from "../../../src/web/index.ts";
import { NOTES_PLUGIN, tempDir } from "../app/support.ts";
import { Browser, CHROMIUM, poll } from "./browser.ts";
import { freePort, panelPlugin, signIn, versionedEntry, webApp } from "./support.ts";

describe.skipIf(CHROMIUM === undefined)("a page", () => {
	let browser: Browser;

	beforeAll(async () => {
		browser = await Browser.start();
	});

	afterAll(async () => {
		await browser?.close();
	});

	it("loads the plugins, applies an edit in place keeping the page's state, and follows the theme", async () => {
		const { app, root } = await webApp(await versionedEntry("1"), await freePort(), {
			plugins: { notes: panelPlugin("Notes", "#123456") },
		});
		try {
			await browser.call("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-color-scheme", value: "dark" }],
			});
			await signIn(browser, app.ownerLink());
			await browser.wait('document.querySelector(".panel")?.textContent === "Notes"');
			await browser.wait('globalThis.connection === "connected"');
			await browser.wait(
				'getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === "#123456"',
			);
			// Component state, then a plugin edit rolled out: the page applies it in place.
			await browser.evaluate('document.getElementById("draft").focus()');
			await browser.type("half-typed");
			await writeFile(join(root, "notes", "web.ts"), panelPlugin("Notes v2", "#654321")["web.ts"]!);
			while (!app.plugins.state.value.dirty.includes("@test/notes"))
				await new Promise((resolve) => setTimeout(resolve, 10));
			const result = await app.applyChanges(context);
			expect(result.steps.map(({ name }) => name)).toEqual(["server", "web"]);
			await browser.wait('document.querySelector(".panel")?.textContent === "Notes v2"');
			await browser.wait(
				'getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === "#654321"',
			);
			expect(await browser.evaluate<string>('document.getElementById("draft").value')).toBe("half-typed");
			expect(await browser.evaluate<number>("globalThis.loads")).toBe(1);
			// The colour scheme changes: the light theme (here the fallback), without a reload.
			await browser.call("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-color-scheme", value: "light" }],
			});
			await browser.wait(
				'getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === "#0b62d6"',
			);
			expect(await browser.evaluate<string>("getComputedStyle(document.documentElement).colorScheme")).toBe("light");
		} finally {
			await app.close(context);
		}
	});

	it("applies the user's theme pick made before the page starts at once", async () => {
		// Plugins compose by name: without a pick, the first dark theme is a-notes' `test`.
		const { app } = await webApp(await versionedEntry("1"), await freePort(), {
			plugins: { "a-notes": panelPlugin("Notes", "#123456"), "b-dusk": panelPlugin("Dusk", "#abcdef", "dusk") },
		});
		try {
			await app.host.root(
				async (ctx) => (await ctx.get(ThemeChoice, {})).choose({ dark: "dusk", light: null }, ctx),
				context,
				{ principal: { kind: "owner" } },
			);
			await browser.call("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-color-scheme", value: "dark" }],
			});
			await signIn(browser, app.ownerLink());
			// No later change of the pick: the current one is the page's theme once it is followed.
			await browser.wait(
				'getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === "#abcdef"',
				10_000,
			);
		} finally {
			await app.close(context);
		}
	});

	it("writes no theme on :root with themes: false, so the app's own variables stand", async () => {
		const { app } = await webApp(await versionedEntry("1", undefined, "{ themes: false }"), await freePort(), {
			plugins: { notes: panelPlugin("Notes", "#123456") },
		});
		try {
			await signIn(browser, app.ownerLink());
			await browser.wait('document.querySelector(".panel")?.textContent === "Notes"');
			expect(await browser.evaluate<string>("document.documentElement.style.cssText")).toBe("");
			expect(
				await browser.evaluate<string>('getComputedStyle(document.documentElement).getPropertyValue("--accent")'),
			).toBe("");
		} finally {
			await app.close(context);
		}
	});

	it("reloads when the server comes back with another base bundle", async () => {
		const port = await freePort();
		const entry = await versionedEntry("1");
		const first = await webApp(entry, port, { plugins: { notes: panelPlugin("Notes", "#123456") } });
		await signIn(browser, first.app.ownerLink());
		await browser.wait('globalThis.version === "1" && globalThis.connection === "connected"');
		await first.app.close(context);
		await browser.wait('globalThis.connection === "waiting" || globalThis.connection === "connecting"');
		await versionedEntry("2", join(entry, ".."));
		const second = await webApp(entry, port, { dataDir: first.dataDir, root: first.root });
		try {
			expect(second.app.web!.base).not.toBe(first.app.web!.base);
			await browser.wait('globalThis.version === "2" && globalThis.connection === "connected"', 60_000);
			// The panel follows the connection by a frame or two (Opus L6).
			await browser.wait('document.querySelector(".panel")?.textContent === "Notes"');
		} finally {
			await second.app.close(context);
		}
	});

	it("records a click as the root of one trace through the server into the worker, stored by the server", async () => {
		const telemetry = await createSqliteTelemetry(await openNodeSqliteDatabase(join(await tempDir(), "t.sqlite")));
		const entry = fileURLToPath(new URL("../fixtures/web/telemetry.ts", import.meta.url));
		const { app } = await webApp(entry, await freePort(), {
			plugins: { notes: NOTES_PLUGIN },
			withWorkers: true,
			telemetry,
		});
		try {
			await signIn(browser, app.ownerLink());
			await browser.evaluate("document.getElementById('write').click()");
			await browser.wait("globalThis.written === 1");
			// The page sends every few seconds, the worker every second, the server writes every second.
			let spans: Awaited<ReturnType<typeof telemetry.findTraces>>["traces"][number]["spans"] = [];
			await poll(
				async () => {
					await telemetry.flush();
					spans = (await telemetry.findTraces({ name: "page.write" })).traces[0]?.spans ?? [];
					return spans.some(({ attributes }) => attributes.type === "test.store");
				},
				30_000,
				"the click's trace",
			);
			const tree = renderTrace(
				spans.map((span) => ({ ...span, attributes: { host: span.attributes["chord.host"] ?? "?" } })),
			).replaceAll(/ \(\+?[\d.]+ms\)/g, "");
			expect(tree.split("\n").filter((line) => !line.includes("·"))).toEqual([
				'page.write host="browser"',
				'  chord.call host="browser"',
				'    chord.relay host="server"',
				'      chord.method host="project|p1"',
				'        chord.method host="project|p1"',
			]);
			const [click] = spans;
			expect(click!.id).toMatch(/^browser:[0-9a-f-]{36}:\d+$/);
			expect(click!.attributes["chord.principal"]).toBe('{"kind":"owner"}');
			expect(new Set(spans.map(({ traceId }) => traceId))).toEqual(new Set([click!.id]));
		} finally {
			await app.close(context);
			await telemetry.close();
		}
	});
});

/** Two connected in-memory WebSocketLike ends for running `startPage` without a browser. */
function socketPair(): { readonly client: WebSocketLike; readonly server: WebSocketLike; open(): void } {
	type Listener = (event: { readonly data: unknown }) => void;
	interface SocketEnd {
		readonly socket: WebSocketLike;
		link(other: SocketEnd): void;
		markOpen(): void;
		emitOpen(): void;
		deliver(buffer: ArrayBuffer): void;
		remoteClose(): void;
	}
	const make = (): SocketEnd => {
		let state = 0;
		let peer: SocketEnd | undefined;
		const listeners = new Map<string, Set<Listener>>();
		const emit = (type: string, event: { readonly data: unknown } = { data: undefined }) => {
			for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
		};
		const socket: WebSocketLike = {
			get readyState() {
				return state;
			},
			binaryType: "arraybuffer",
			send(data) {
				if (state !== 1 || peer === undefined) return;
				const copy = new Uint8Array(data).buffer;
				const target = peer;
				queueMicrotask(() => target.deliver(copy));
			},
			close() {
				if (state === 3) return;
				state = 3;
				emit("close");
				peer?.remoteClose();
			},
			addEventListener(type: string, listener: Listener) {
				let set = listeners.get(type);
				if (set === undefined) {
					set = new Set();
					listeners.set(type, set);
				}
				set.add(listener);
			},
			removeEventListener(type: string, listener: Listener) {
				listeners.get(type)?.delete(listener);
			},
		};
		return {
			socket,
			link(other: SocketEnd) {
				peer = other;
			},
			markOpen() {
				state = 1;
			},
			emitOpen() {
				emit("open");
			},
			deliver(buffer: ArrayBuffer) {
				if (state === 1) emit("message", { data: buffer });
			},
			remoteClose() {
				if (state === 3) return;
				state = 3;
				emit("close");
			},
		};
	};
	const a = make();
	const b = make();
	a.link(b);
	b.link(a);
	return {
		client: a.socket,
		server: b.socket,
		open() {
			a.markOpen();
			b.markOpen();
			a.emitOpen();
			b.emitOpen();
		},
	};
}

describe("startPage telemetry cleanup", () => {
	it("stops its telemetry interval, visibilitychange listener and PageTelemetry hold when client.stop runs (S04R4-1)", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
		const visibilityListeners = new Set<() => void>();
		const documentStub = {
			visibilityState: "visible" as "visible" | "hidden",
			documentElement: { lang: "", dir: "" },
			querySelectorAll: () => [],
			addEventListener: (type: string, listener: () => void) => {
				if (type === "visibilitychange") visibilityListeners.add(listener);
			},
			removeEventListener: (type: string, listener: () => void) => {
				if (type === "visibilitychange") visibilityListeners.delete(listener);
			},
		};
		const windowStub = {
			addEventListener: () => {},
			removeEventListener: () => {},
		};
		vi.stubGlobal("chordPage", { base: "b1", styles: {}, links: {}, watching: () => {}, queued: [] });
		vi.stubGlobal("document", documentStub);
		vi.stubGlobal("window", windowStub);
		vi.stubGlobal("addEventListener", () => {});
		vi.stubGlobal("removeEventListener", () => {});
		vi.stubGlobal("navigator", { onLine: true, languages: ["en"] });

		const ingested: StoredSpan[] = [];
		let activeHolds = 0;
		const errors: unknown[] = [];
		const server = createHost<{ readonly kind: "owner" }>({
			address: hostKind("server")(),
			principal: { kind: "owner" },
			onError: (error) => errors.push(["server", error]),
		});
		const facet = defineFacet<{ readonly kind: "owner" }>((host) => {
			host.serve(PageTelemetry, (_params, _principal, self) => {
				self.open(
					async () => {
						activeHolds++;
						return true;
					},
					() => {
						activeHolds--;
					},
				);
				return {
					ingest: async ({ spans }) => {
						ingested.push(...spans);
						return { written: spans.length, dropped: 0 };
					},
				};
			});
		});
		const pair = socketPair();
		const states: string[] = [];
		const takeSpy = vi.spyOn(TelemetryRecorder.prototype, "take");
		try {
			await server.load([{ name: "test.telemetry", facet }], context);
			server.accept(webSocketLink(pair.server), { principal: { kind: "owner" } }, context);

			const client = await startPage<{ readonly kind: "owner" }>({
				connect: () => {
					queueMicrotask(() => pair.open());
					return pair.client;
				},
				modules: {},
				telemetry: true,
				themes: false,
				follow: false,
				onConnection: (state) => states.push(state),
				onError: (error) => errors.push(["client", error]),
				render: () => {},
			});
			const flush = async () => {
				for (let i = 0; i < 6; i++) await new Promise((resolve) => setImmediate(resolve));
			};
			// Flush microtasks so the socket opens, handshakes and binds the PageTelemetry hold on the server.
			await flush();
			expect(errors).toEqual([]);
			expect(states).toEqual(["connecting", "connected"]);
			expect(activeHolds).toBe(1);

			// Record a span and verify the 3 s interval sends it while running.
			await client.host.root(async () => {}, context, { trace: { name: "before.stop" } });
			await vi.advanceTimersByTimeAsync(3000);
			await flush();
			expect(ingested.map((span) => span.name)).toContain("before.stop");

			// Queue another span right before stopping, then stop the page client.
			await client.host.root(async () => {}, context, { trace: { name: "queued.at.stop" } });
			takeSpy.mockClear();

			await client.stop(context);
			await flush();

			// The PageTelemetry hold, interval timer and visibilitychange listener must all be gone.
			expect(activeHolds).toBe(0);
			expect(vi.getTimerCount()).toBe(0);
			expect(visibilityListeners.size).toBe(0);

			// Advancing time and firing visibilitychange after stop must not attempt any further sends.
			await vi.advanceTimersByTimeAsync(10_000);
			documentStub.visibilityState = "hidden";
			for (const listener of [...visibilityListeners]) listener();
			await vi.advanceTimersByTimeAsync(0);
			expect(takeSpy).not.toHaveBeenCalled();

			// Stopping a second time is idempotent.
			await expect(client.stop(context)).resolves.toBeUndefined();
		} finally {
			takeSpy.mockRestore();
			vi.unstubAllGlobals();
			vi.useRealTimers();
			await server.close(context);
		}
	});
});
