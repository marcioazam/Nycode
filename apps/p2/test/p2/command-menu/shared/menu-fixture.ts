// The harness of the command menu's browser tests: a fixture with the faux provider's models.json and auth.json,
// a signed-in browser at 1280x800, and the menu's drivers (open it, type, press keys, read its rows).
// The state is the module's own: node:test runs every test file in a process of its own.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { Models } from "../../../../plugins/models/contract.ts";
import { SESSIONS_OWNER, Sessions, type SessionsOwner } from "../../../../plugins/sessions/contract.ts";
import { localSystem, terminalDaemon } from "../../../../plugins/terminals/daemon/daemon.ts";
import type { Host } from "../../../../src/runtime/chord.ts";
import { Browser, COMPOSER } from "../../browser.ts";
import { type Fixture, holdWith, startFixture, until } from "../../helpers.ts";

export type Platform = "mac" | "other";

/** What the open menu shows, or null while it is closed. */
export type MenuState = {
	chip: string | null;
	crumbs: string[];
	query: string;
	placeholder: string;
	/** The groups on screen (a group without rows is hidden by CSS), each with its rows' titles. */
	groups: [string, string[]][];
	selected: string | null;
	count: string;
	empty: boolean;
	focused: boolean;
};

const MENU = `(() => {
	const menu = document.querySelector('.command-menu');
	if (!menu) return null;
	const input = menu.querySelector('input[role=combobox]');
	return {
		chip: menu.querySelector('.command-chip')?.textContent ?? null,
		crumbs: [...menu.querySelectorAll('.command-crumb')].map((e) => e.textContent),
		query: input.value,
		placeholder: input.placeholder,
		groups: [...menu.querySelectorAll('.command-group')].filter((g) => getComputedStyle(g).display !== 'none').map((g) => [g.querySelector('.command-heading').textContent, [...g.querySelectorAll('[role=option] .command-title')].map((e) => e.textContent)]),
		selected: menu.querySelector('[role=option][aria-selected=true] .command-title')?.textContent ?? null,
		count: menu.querySelector('.command-count').textContent,
		empty: Boolean(menu.querySelector('.empty-note')),
		focused: document.activeElement === input,
	};
})()`;

/** Whether the menu is open, as an expression. */
export const OPEN = `Boolean(document.querySelector('.command-menu'))`;
export const CLOSED = `!document.querySelector('.command-menu')`;
/** Every row title of the open menu, as an expression. */
export const TITLES = `[...document.querySelectorAll('.command-menu [role=option] .command-title')].map((e) => e.textContent)`;
export const SELECTED = `document.querySelector('.command-menu [role=option][aria-selected=true] .command-title')?.textContent`;
const RECENTS = "p2-command-recents-v1";
/** The footer's model and thinking links, as "Model · level". */
export const FOOTER = `[...document.querySelectorAll('.model-controls .footer-action')].map((e) => e.textContent).join(' · ')`;
/** Whether the announced count is the number of rows shown. */
export const COUNTED = `(() => { const n = document.querySelectorAll('.command-menu [role=option]').length; return document.querySelector('.command-menu .command-count')?.textContent === (n === 1 ? '1 result' : n + ' results'); })()`;

/** The DevTools key fields of the keys the tests press; letters are derived. */
const KEYS: Record<string, { code: string; keyCode: number }> = {
	ArrowDown: { code: "ArrowDown", keyCode: 40 },
	ArrowUp: { code: "ArrowUp", keyCode: 38 },
	Enter: { code: "Enter", keyCode: 13 },
	Escape: { code: "Escape", keyCode: 27 },
	Backspace: { code: "Backspace", keyCode: 8 },
	Tab: { code: "Tab", keyCode: 9 },
};

/**
 * The models.json of the fixture: the faux model with thinking, and a second one, so a change is visible; and a second
 * provider with a model of the same name (as Bedrock has Anthropic's), never called.
 */
const MODELS_JSON = {
	providers: {
		faux: {
			modelOverrides: { "faux-1": { reasoning: true } },
			models: [{ id: "faux-2", name: "Faux Two", reasoning: true }],
		},
		mirror: {
			baseUrl: "http://127.0.0.1:9/v1",
			api: "openai-completions",
			apiKey: "fixture",
			models: [{ id: "mirror-two", name: "Faux Two" }],
		},
	},
};

export let terminalUnavailable: string | undefined;
try {
	const system = localSystem();
	await terminalDaemon(system.platform, system.arch, true);
} catch (error) {
	terminalUnavailable = String(error);
}

// Live bindings the test bodies use bare, as the original file's describe-scoped `let`s: assigned by
// `startMenuFixture` (the files' before()) before any test runs.
export let fixture: Fixture;
export let browser: Browser;
export let owner: Host;
export let sessions: SessionsOwner;
export let userAgent: string;
export let base: string;

/** Starts the fixture and the browser the menu's tests drive; the after() of every command-menu file. */
export async function startMenuFixture(): Promise<void> {
	fixture = await startFixture({ web: true });
	writeFileSync(join(fixture.dataDir, "models.json"), JSON.stringify(MODELS_JSON));
	// The pickers list signed-in providers' models only: a key for the faux provider (no real provider is called).
	writeFileSync(
		join(fixture.dataDir, "auth.json"),
		JSON.stringify({ faux: { type: "api_key", key: "fixture" }, mirror: { type: "api_key", key: "fixture" } }),
		{ mode: 0o600 },
	);
	owner = fixture.browser();
	const models = await holdWith(owner, Models, {});
	await until(models.resources, (resources) =>
		Boolean(
			resources?.models.some((model) => model.modelId === "faux-2") &&
				resources.models.some((model) => model.modelId === "mirror-two") &&
				resources.credentials.some((credential) => credential.providerId === "faux") &&
				resources.credentials.some((credential) => credential.providerId === "mirror"),
		),
	);
	await models.setDefault({ provider: "faux", modelId: "faux-1", thinkingLevel: "off" }, BACKGROUND_CONTEXT);
	sessions = await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER);
	browser = await Browser.start();
	await browser.signIn(fixture.owner);
	userAgent = ((await browser.call("Browser.getVersion")) as { userAgent: string }).userAgent;
	base = `http://127.0.0.1:${fixture.server.port}`;
}

export async function closeMenuFixture(): Promise<void> {
	await browser?.close();
	await fixture?.close();
}

export const create = async (title: string) =>
	(await sessions.create({ cwd: fixture.workspace, title }, BACKGROUND_CONTEXT)).id;

/** Waits until the catalog says session `id` runs `modelId` at `level`. */
export const configured = (id: string, modelId: string, level: string) =>
	until(sessions.sessions, (rows) => {
		const row = rows?.find((each) => each.id === id);
		return row?.model.modelId === modelId && row.thinkingLevel === level;
	});

/**
 * Opens `path` at 1280×800 as a page on `platform` (the menu's key table reads navigator.platform at load) and waits
 * for `ready` (a selector) while online.
 */
export const load = async (path: string, platform: Platform = "mac", ready = COMPOSER) => {
	await browser.metrics(1280, 800);
	await browser.call("Emulation.setUserAgentOverride", {
		userAgent,
		platform: platform === "mac" ? "MacIntel" : "Linux x86_64",
	});
	await browser.open(`${base}${path}`);
	await browser.evaluate(`localStorage.removeItem(${JSON.stringify(RECENTS)})`);
	await browser.wait(`document.querySelector(${JSON.stringify(ready)}) && !document.querySelector('.offline')`);
};

/** Opens a session's page and waits for its title in the top bar. */
export const openSession = async (id: string, title: string, platform: Platform = "mac") => {
	await load(`/s/${id}`, platform);
	await browser.wait(`document.querySelector('.topbar h1')?.textContent===${JSON.stringify(title)}`);
};

/** Presses `key` (a name of KEYS or a letter) with the given modifiers, as a real keyboard would. */
export const press = async (key: string, modifiers: { ctrl?: boolean; meta?: boolean } = {}) => {
	const known = KEYS[key] ?? { code: `Key${key.toUpperCase()}`, keyCode: key.toUpperCase().charCodeAt(0) };
	const flags = (modifiers.ctrl ? 2 : 0) | (modifiers.meta ? 4 : 0);
	const event = { key, code: known.code, windowsVirtualKeyCode: known.keyCode, modifiers: flags };
	await browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", ...event });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...event });
};

/** Cmd+K on macOS, Ctrl+K elsewhere. */
export const commandK = (platform: Platform = "mac") =>
	press("k", platform === "mac" ? { meta: true } : { ctrl: true });

export const type = (text: string) => browser.call("Input.insertText", { text });

export const menu = () => browser.evaluate<MenuState | null>(MENU);

/**
 * Opens the menu and waits for its input to have focus and its rows to settle: rows behind a `Shown` wrapper (Archive
 * session) appear once their plugin's state arrived, and the count follows them.
 */
export const openMenu = async (platform: Platform = "mac") => {
	await commandK(platform);
	await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
	await browser.wait(COUNTED);
};

/** Types `query` into the open menu and waits until the highlighted row is `title`, then presses Enter. */
export const run = async (query: string, title: string) => {
	await type(query);
	await browser
		.wait(`${SELECTED}===${JSON.stringify(title)}`)
		.catch(async () => assert.fail(`"${title}" not highlighted: ${JSON.stringify(await menu())}`));
	await press("Enter");
};

/** Moves the mouse to the middle of the element `expression` evaluates to. */
export const hover = async (expression: string) => {
	const point = await browser.evaluate<{ x: number; y: number }>(
		`(() => { const r = (${expression}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
	);
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
};

/** The selector of a session's item in the sidebar's sessions without a project (every fixture session is one). */
export const sidebarRow = (id: string) =>
	`.sidebar-section[data-key=other] .nav-row:has(> a.session-main[href="/s/${id}"])`;
