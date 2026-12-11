import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exportFromFile } from "../../../../src/core/export-html/index.ts";
import { CURRENT_SESSION_VERSION, type SessionHeader } from "../../../../src/core/session/session-manager.ts";
import { initTheme } from "../../../../src/modes/interactive/theme/theme.ts";
import { must } from "../must.ts";

let tempDir: string;
let n = 0;

async function exportHtml(): Promise<string> {
	const header = {
		type: "session",
		version: CURRENT_SESSION_VERSION,
		id: `csp-${n}`,
		timestamp: new Date(0).toISOString(),
		cwd: tempDir,
	} satisfies SessionHeader;
	const sessionPath = join(tempDir, `session-${n}.jsonl`);
	writeFileSync(sessionPath, `${JSON.stringify(header)}\n`);
	return readFileSync(await exportFromFile(sessionPath, join(tempDir, `out-${n++}.html`)), "utf8");
}

const nonceOf = (html: string) =>
	must(/<meta http-equiv="Content-Security-Policy" content="[^"]*'nonce-([^']+)'/.exec(html)?.[1], "nonce");

beforeAll(() => {
	initTheme("dark");
	tempDir = mkdtempSync(join(tmpdir(), "nycode-export-csp-"));
});
afterAll(() => rmSync(tempDir, { recursive: true, force: true }));

describe("exported HTML Content-Security-Policy", () => {
	it("carries a policy with a per-export nonce and no unsafe-inline for scripts", async () => {
		const html = await exportHtml();
		const nonce = nonceOf(html);
		expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
		const csp = must(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1], "csp");
		const directives = Object.fromEntries(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));
		expect(directives["default-src"]).toEqual(["'none'"]);
		expect(directives["script-src"]).toEqual([`'nonce-${nonce}'`]);
		expect(directives["style-src"]).toEqual([`'nonce-${nonce}'`]);
		expect(directives["style-src-attr"]).toEqual(["'unsafe-inline'"]);
		expect(directives["base-uri"]).toEqual(["'none'"]);
		expect(csp).not.toContain("unsafe-eval");
		expect(html).not.toContain("{{");
		// The policy is first in <head>, before any script or style it governs.
		expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<style"));
	});

	it("puts the nonce on every inline script and style block, and uses a new nonce per export", async () => {
		const [a, b] = [await exportHtml(), await exportHtml()];
		const nonce = nonceOf(a);
		expect(nonceOf(b)).not.toBe(nonce);
		const blocks = [...a.matchAll(/^ {2}<(script|style)\b([^>]*)>/gm)].filter(
			(m) => !m[2]?.includes('type="application/json"'),
		);
		expect(blocks.map((m) => m[1])).toEqual(["style", "script", "script", "script", "script"]);
		for (const block of blocks) expect(block[2]).toBe(` nonce="${nonce}"`);
		expect(a.split(nonce).length - 1).toBe(blocks.length + 2);
	});

	it("has no inline event-handler attribute in the page or its viewer script", async () => {
		const html = await exportHtml();
		const [, body = ""] = html.split("<body>");
		const viewer = must(
			[...html.matchAll(/<script nonce="[^"]*">([\s\S]*?)<\/script>/g)].at(-1)?.[1],
			"viewer script",
		);
		// The markup between script elements, cut out by index: a regex replace that removes them reads as an HTML
		// sanitizer to CodeQL, and this one only reads a page the test itself exported.
		let outsideScripts = "";
		let from = 0;
		for (const script of body.matchAll(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi)) {
			outsideScripts += body.slice(from, script.index);
			from = script.index + script[0].length;
		}
		outsideScripts += body.slice(from);
		expect(outsideScripts).not.toMatch(/\son[a-z]+=/i);
		expect(viewer).not.toMatch(/\son(click|error|load)=/i);
	});

	it("still toggles an expandable block and its expandable ancestors through the delegated click listener", async () => {
		const html = await exportHtml();
		const sessionData = must(
			/<script id="session-data" type="application\/json">([^<]+)<\/script>/.exec(html)?.[1],
			"data",
		);
		const scripts = [...html.matchAll(/<script nonce="[^"]*">([\s\S]*?)<\/script>/g)].map((m) =>
			must(m[1], "script"),
		);
		const viewer = must(scripts.pop(), "viewer");
		const noopClassList = { add() {}, remove() {}, toggle() {} };
		const stubElement = () => ({
			addEventListener() {},
			classList: noopClassList,
			style: { setProperty() {} },
			dataset: {},
			getBoundingClientRect: () => ({ width: 400 }),
			setAttribute() {},
		});
		const listeners: Record<string, Array<(event: unknown) => void>> = {};
		class FakeElement {
			toggled: string[] = [];
			readonly attrs: Record<string, string>;
			readonly parentElement: FakeElement | null;
			constructor(attrs: Record<string, string>, parentElement: FakeElement | null = null) {
				this.attrs = attrs;
				this.parentElement = parentElement;
			}
			hasAttribute = (name: string) => name in this.attrs;
			getAttribute = (name: string) => this.attrs[name] ?? null;
			classList = { toggle: (name: string) => this.toggled.push(name) };
			closest(selector: string): FakeElement | null {
				const name = selector === "a" ? "href" : selector.slice(1, -1);
				for (let el: FakeElement | null = this; el; el = el.parentElement) if (name in el.attrs) return el;
				return null;
			}
		}
		let selection = "";
		const context = createContext({
			atob,
			TextDecoder,
			URLSearchParams,
			Element: FakeElement,
			getComputedStyle: () => ({ getPropertyValue: () => "" }),
			localStorage: { getItem: () => null, setItem() {} },
			document: {
				getElementById: (id: string) => (id === "session-data" ? { textContent: sessionData } : stubElement()),
				querySelector: () => null,
				querySelectorAll: () => [],
				addEventListener: (type: string, fn: (event: unknown) => void) => {
					listeners[type] = [...(listeners[type] ?? []), fn];
				},
				documentElement: { style: { setProperty() {} } },
				body: { classList: noopClassList },
			},
			window: {
				location: { search: "" },
				addEventListener() {},
				removeEventListener() {},
				matchMedia: () => ({ matches: false }),
				getSelection: () => ({ toString: () => selection }),
				innerWidth: 1200,
			},
		});
		for (const script of scripts) runInContext(script, context);
		runInContext(viewer.replace("// Initial render", "return;\n// Initial render"), context);

		const outer = new FakeElement({ "data-toggle": "expanded" });
		const inner = new FakeElement({ "data-toggle": "params-expanded" }, outer);
		const link = new FakeElement({ href: "x", "data-toggle": "expanded", "data-toggle-skip-links": "" }, inner);
		const clickListeners = must(listeners.click, "click listener");
		const click = (target: FakeElement) => {
			for (const fn of clickListeners) fn({ target });
		};

		click(inner);
		expect([inner.toggled, outer.toggled]).toEqual([["params-expanded"], ["expanded"]]);
		selection = "selected text";
		click(inner);
		expect([inner.toggled, outer.toggled]).toEqual([["params-expanded"], ["expanded"]]);
		selection = "";
		click(link);
		expect(link.toggled).toEqual([]);
		expect([inner.toggled.length, outer.toggled.length]).toEqual([2, 2]);
	});
});
