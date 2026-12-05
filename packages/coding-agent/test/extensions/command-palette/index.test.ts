import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import comandos from "../../../src/extensions/command-palette/index.ts";

// The rendering reads TERM: pin it so the suite does not depend on the shell it runs in.
beforeEach(() => {
	vi.stubEnv("TERM", "xterm-256color");
});
afterEach(() => {
	vi.unstubAllEnvs();
});

const G = "__nycodeHarnessComandos";

// Same bridge shape as src/extensions/command-palette/index.ts.
type Ponte = { openShortcuts: (inserir: (s: string) => void) => void };
const ponte = () => (globalThis as unknown as Record<string, Ponte | undefined>)[G];
const limpaPonte = () => {
	delete (globalThis as unknown as Record<string, Ponte | undefined>)[G];
};

function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`missing ${what}`);
	return value;
}

type Handler = (event: unknown, ctx: unknown) => unknown;

function nycode() {
	const cmds: string[] = [];
	const on: Record<string, Handler> = {};
	return {
		cmds,
		on,
		// partial fake: only registerCommand/on are used by the module
		api: {
			registerCommand: (n: string) => cmds.push(n),
			on: (e: string, f: Handler) => {
				on[e] = f;
			},
		} as unknown as ExtensionAPI,
	};
}

test("NYCODE_COMANDOS=0 não registra nada", () => {
	process.env.NYCODE_COMANDOS = "0";
	const p = nycode();
	comandos(p.api);
	assert.deepEqual(p.cmds, []);
	assert.deepEqual(Object.keys(p.on), []);
	delete process.env.NYCODE_COMANDOS;
});

test("registra /atalhos; session_start instala o provider e expõe o gancho do painel; sem UI nada", async () => {
	limpaPonte();
	const p = nycode();
	comandos(p.api);
	assert.deepEqual(p.cmds, ["atalhos"]);
	await must(p.on.session_start, "session_start")({}, { hasUI: false });
	assert.equal(ponte(), undefined);
	const provs: unknown[] = [];
	let entrada: ((data: string) => unknown) | undefined;
	const ctx = {
		hasUI: true,
		ui: {
			addAutocompleteProvider: (f: unknown) => provs.push(f),
			onTerminalInput: (f: (data: string) => unknown) => {
				entrada = f;
			},
			getEditorText: () => "/model",
			custom: async () => undefined,
		},
	};
	await must(p.on.session_start, "session_start")({}, ctx);
	assert.equal(provs.length, 1);
	assert.equal(typeof must(ponte(), "ponte").openShortcuts, "function");
	assert.equal(typeof entrada, "function");
	limpaPonte();
});

test("Enter com “/cmd” no editor grava o recente; texto comum e Shift+Enter não", async () => {
	const f = join(mkdtempSync(join(tmpdir(), "idx-")), "ui-state.json");
	process.env.NYCODE_UI_STATE = f;
	limpaPonte();
	const p = nycode();
	comandos(p.api);
	let texto = "/diff";
	let entrada: ((data: string) => unknown) | undefined;
	await must(p.on.session_start, "session_start")(
		{},
		{
			hasUI: true,
			ui: {
				addAutocompleteProvider() {},
				onTerminalInput: (fn: (data: string) => unknown) => {
					entrada = fn;
				},
				getEditorText: () => texto,
				custom: async () => undefined,
			},
		},
	);
	const input = must(entrada, "entrada");
	input("\x1b[13;2u"); // shift+enter: nova linha
	assert.throws(() => readFileSync(f));
	texto = "olá";
	input("\r");
	assert.throws(() => readFileSync(f));
	texto = "/diff";
	assert.equal(input("\r"), undefined);
	assert.deepEqual(JSON.parse(readFileSync(f, "utf8")).recentCommands, ["diff"]);
	delete process.env.NYCODE_UI_STATE;
	limpaPonte();
});

test("session_shutdown limpa a ponte; falha do painel com ctx obsoleto não relança", async () => {
	limpaPonte();
	const p = nycode();
	comandos(p.api);
	let obsoleto = false;
	const avisos: string[] = [];
	const ctx = {
		hasUI: true,
		ui: {
			addAutocompleteProvider() {},
			onTerminalInput() {},
			getEditorText: () => "",
			custom: async () => {
				throw new Error("boom");
			},
			notify: (msg: string) => {
				if (obsoleto) throw new Error("stale");
				avisos.push(msg);
			},
		},
	};
	await must(p.on.session_start, "session_start")({}, ctx);
	must(ponte(), "ponte").openShortcuts(() => {});
	await new Promise((r) => setTimeout(r, 20));
	assert.equal(avisos.length, 1);
	obsoleto = true;
	must(ponte(), "ponte").openShortcuts(() => {});
	await new Promise((r) => setTimeout(r, 20)); // rejeição não tratada derrubaria o teste
	assert.equal(typeof p.on.session_shutdown, "function");
	must(p.on.session_shutdown, "session_shutdown")({}, ctx);
	assert.equal(ponte(), undefined);
});
