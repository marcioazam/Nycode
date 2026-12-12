// Ported from the pre-migration harness: extensions/headless-lean/index.test.ts (items 8, 9 and H9), split off to keep files under 800 lines.
import assert from "node:assert/strict";
import { test } from "vitest";
import {
	BASH_BG_TIMEOUT_DESCRIPTION,
	dropBackgroundParam,
	rewriteTimeoutDescription,
	trimDocs,
	trimTools,
} from "../../../src/extensions/headless-lean/index.ts";
import { AN, CC, FLOOR, floorPayload, IDENTITY, load, must, run, type Sys, withConfig } from "./helpers.ts";

// --- item 8: sem `todo` e sem a seção <docs> na sessão headless de topo ---
const DOCS =
	"<docs>\nNycode documentation (read only when the user asks about the harness itself):\n- Main: /x/README.md\n</docs>";
const withDocs = () => floorPayload(`Intro\n\n<tools>\n- read\n</tools>\n\n${DOCS}\n\n<headless>\nx\n</headless>`);

test("trimTools tira só todo", () => {
	assert.deepEqual(trimTools(["read", "todo", "bash", "codemode"]), ["read", "bash", "codemode"]);
	assert.deepEqual(trimTools(["read", "edit"]), ["read", "edit"]);
});

test("trimDocs tira a seção <docs> e o resto fica; sem a seção ou sem system, payload intacto", () => {
	const out = trimDocs(withDocs()) as Sys;
	assert.equal(
		must(out.system[1], "system block").text,
		"Intro\n\n<tools>\n- read\n</tools>\n\n<headless>\nx\n</headless>",
	);
	assert.equal(must(out.system[0], "system block").text, IDENTITY);
	const none = floorPayload("sem docs");
	assert.equal(trimDocs(none), undefined);
	assert.equal(trimDocs({}), undefined);
	assert.equal(trimDocs({ system: "x" }), undefined);
});

test("handler: topo sem UI perde <docs> (com ou sem piso); subagente, UI e NYCODE_HEADLESS_TRIM=0 mantêm", () => {
	const has = (out: unknown) => (out as Sys).system.some((b) => b.text.includes("<docs>"));
	withConfig(FLOOR, (dir) => {
		assert.equal(has(run({ NYCODE_CODING_AGENT_DIR: dir }, { hasUI: false, ...AN }, withDocs())), false);
		assert.equal(has(run({}, { hasUI: false, ...AN }, withDocs())), false); // piso indisponível não impede o corte
		assert.equal(
			has(run({ NYCODE_CODING_AGENT_DIR: dir, NYCODE_SUBAGENT_DEPTH: "1" }, { hasUI: false, ...AN }, withDocs())),
			true,
		);
		assert.equal(has(run({ NYCODE_CODING_AGENT_DIR: dir }, { hasUI: true, ...AN }, withDocs())), true);
		assert.equal(
			has(run({ NYCODE_CODING_AGENT_DIR: dir, NYCODE_HEADLESS_TRIM: "0" }, { hasUI: false, ...AN }, withDocs())),
			true,
		);
	});
});

test("session_start: topo sem UI tira todo; NYCODE_HEADLESS_TRIM=0, NYCODE_HEADLESS_TOOLS=all, subagente e UI mantêm", () => {
	const tools = ["read", "bash", "todo", "subagent", "memory"];
	const cases: Array<[Record<string, string>, boolean, string[] | undefined]> = [
		[{}, false, ["read", "bash"]],
		[{ NYCODE_HEADLESS_TRIM: "0" }, false, ["read", "bash", "todo"]],
		[{ NYCODE_HEADLESS_TOOLS: "all" }, false, undefined],
		[{ NYCODE_SUBAGENT_DEPTH: "1" }, false, undefined],
		[{}, true, undefined],
	];
	for (const [env, hasUI, want] of cases) {
		const { handlers, sets, restore } = load(tools, env);
		try {
			must(handlers.session_start, "session_start")({}, { hasUI });
			assert.deepEqual(sets.at(-1), want, JSON.stringify(env));
		} finally {
			restore();
		}
	}
});

// --- item 9: sem UI, `run_in_background` sai do esquema do shell (backgroundAllowed exige UI) ---
const BG = { anyOf: [{ type: "boolean" }, { type: "null" }] };
const shellPayload = (name: string, required: string[]) => ({
	system: [{ type: "text", text: "x", cache_control: { ...CC } }],
	tools: [
		{ name: "Read", input_schema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } },
		{
			name,
			input_schema: {
				type: "object",
				properties: { command: { type: "string" }, timeout: { type: "number" }, run_in_background: BG },
				required,
			},
		},
	],
	messages: [],
});
type Tools = { tools: Array<{ name: string; input_schema: { properties: object; required: string[] } }> };

test("dropBackgroundParam tira run_in_background de bash e powershell (OAuth ou não), estrito ou não", () => {
	for (const name of ["bash", "Bash", "powershell", "PowerShell"]) {
		for (const required of [["command", "timeout", "run_in_background"], ["command"]]) {
			const out = dropBackgroundParam(shellPayload(name, required)) as Tools;
			const shell = must(out.tools[1], "shell tool");
			assert.deepEqual(Object.keys(shell.input_schema.properties), ["command", "timeout"], name);
			assert.ok(!shell.input_schema.required.includes("run_in_background"), name);
			assert.ok(shell.input_schema.required.includes("command"), name);
			assert.deepEqual(must(out.tools[0], "read").input_schema.required, ["path"]);
		}
	}
});

test("dropBackgroundParam não muda o esquema compartilhado e não toca outras ferramentas", () => {
	// sem modo estrito o conversor do Anthropic reusa `properties` do esquema TypeBox da ferramenta
	const shared = { command: { type: "string" }, run_in_background: BG };
	const p = {
		tools: [{ name: "bash", input_schema: { type: "object", properties: shared, required: ["command"] } }],
	};
	assert.ok(dropBackgroundParam(p));
	assert.deepEqual(Object.keys(shared), ["command", "run_in_background"]);
	const other = shellPayload("run", ["command"]);
	assert.equal(dropBackgroundParam(other), undefined);
	assert.equal(dropBackgroundParam(shellPayload("bash", ["command"]).tools.slice(0, 1)), undefined);
	for (const c of [null, {}, { tools: "x" }, { tools: [null, { name: 1 }, { name: "bash" }] }])
		assert.equal(dropBackgroundParam(c), undefined);
});

test("handler: sem UI (topo ou subagente) tira run_in_background; com UI ou fork snapshot mantém", () => {
	const has = (out: unknown) =>
		Object.keys(must((out as Tools).tools[1], "shell tool").input_schema.properties).includes("run_in_background");
	const req = () => shellPayload("Bash", ["command", "timeout", "run_in_background"]);
	assert.equal(has(run({}, { hasUI: false, ...AN }, req())), false);
	assert.equal(has(run({ NYCODE_SUBAGENT_DEPTH: "1" }, { hasUI: false, ...AN }, req())), false);
	assert.equal(has(run({}, { hasUI: true, ...AN }, req())), true);
	assert.equal(has(run({ NYCODE_FORK_SNAPSHOT: "1" }, { hasUI: false, ...AN }, req())), true);
});

// H9 (ADR-0053): top-level headless keeps a bash command at its timeout running in the background
const bashTools = (name = "bash") => {
	const timeout = { type: "number", description: "old text" };
	return { tools: [{ name, input_schema: { properties: { command: {}, timeout }, required: ["command"] } }], timeout };
};
type ToolShape = { input_schema: { properties: { timeout?: { description?: string } } } };
const timeoutDescription = (payload: unknown, i = 0) =>
	(payload as { tools: ToolShape[] }).tools[i]?.input_schema.properties.timeout?.description;

test("H9: rewriteTimeoutDescription swaps the bash timeout text in new objects, shared schema untouched; powershell is not wrapped, so it keeps its text", () => {
	for (const name of ["bash", "Bash"]) {
		const payload = bashTools(name);
		assert.equal(rewriteTimeoutDescription(payload), payload);
		assert.equal(timeoutDescription(payload), BASH_BG_TIMEOUT_DESCRIPTION);
		assert.equal(payload.timeout.description, "old text");
	}
	const pwsh = bashTools("powershell");
	assert.equal(rewriteTimeoutDescription(pwsh), undefined);
	assert.equal(timeoutDescription(pwsh), "old text");
	assert.equal(
		BASH_BG_TIMEOUT_DESCRIPTION,
		"Timeout in seconds (default 120, max 600). A command still running at its timeout is not killed: it keeps running in the background, and the result gives its pid and log path.",
	);
	// strict mode: the description sits in the number branch of the anyOf, and the old one must not survive anywhere
	const strict = {
		tools: [
			{
				name: "bash",
				input_schema: {
					properties: { timeout: { anyOf: [{ type: "number", description: "old text" }, { type: "null" }] } },
				},
			},
		],
	};
	assert.equal(rewriteTimeoutDescription(strict), strict);
	assert.deepEqual(strict.tools[0]?.input_schema.properties.timeout, {
		anyOf: [{ type: "number", description: BASH_BG_TIMEOUT_DESCRIPTION }, { type: "null" }],
	});
	assert.equal(rewriteTimeoutDescription({ tools: [{ name: "read" }] }), undefined);
	assert.equal(rewriteTimeoutDescription({}), undefined);
});

test("H9: before_provider_request rewrites only in a top-level session without UI where the bash tool keeps the command running with 120/600 s", () => {
	const cases: Array<[string, Record<string, string>, boolean, Record<string, unknown>, string]> = [
		["top level", {}, false, {}, BASH_BG_TIMEOUT_DESCRIPTION],
		["depth 0", { NYCODE_SUBAGENT_DEPTH: "0" }, false, {}, BASH_BG_TIMEOUT_DESCRIPTION],
		[
			"setting on in settings",
			{},
			false,
			{ tools: { bash: { backgroundOnTimeout: true } } },
			BASH_BG_TIMEOUT_DESCRIPTION,
		],
		["env switch off", { NYCODE_BASH_TIMEOUT_BG: "0" }, false, {}, "old text"],
		["setting off", {}, false, { tools: { bash: { backgroundOnTimeout: false } } }, "old text"],
		["background tasks disabled", { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" }, false, {}, "old text"],
		["user tools.timeouts.bash", {}, false, { tools: { timeouts: { bash: 300000 } } }, "old text"],
		["user BASH_DEFAULT_TIMEOUT_MS", { BASH_DEFAULT_TIMEOUT_MS: "90000" }, false, {}, "old text"],
		["user BASH_MAX_TIMEOUT_MS", { BASH_MAX_TIMEOUT_MS: "300000" }, false, {}, "old text"],
		["subagent", { NYCODE_SUBAGENT_DEPTH: "1" }, false, {}, "old text"],
		["fork snapshot", { NYCODE_FORK_SNAPSHOT: "1" }, false, {}, "old text"],
		["UI session", {}, true, {}, "old text"],
	];
	for (const [name, env, hasUI, settings, expected] of cases) {
		const payload = bashTools();
		const out = run(env, { ...AN, hasUI }, payload, settings);
		assert.equal(timeoutDescription(out), expected, name);
		assert.equal(payload.timeout.description, "old text");
	}
});

test("H9: the bash policy is read once in session_start, not per provider request, and still rewrites the description", () => {
	const { handlers, restore, settingsCalls } = load(["read", "bash"]);
	try {
		must(handlers.session_start, "session_start")({}, { hasUI: false });
		assert.equal(settingsCalls(), 1);
		for (let i = 0; i < 3; i++) {
			const out = must(handlers.before_provider_request, "before_provider_request")(
				{ payload: bashTools() },
				{ hasUI: false, ...AN },
			);
			assert.equal(timeoutDescription(out), BASH_BG_TIMEOUT_DESCRIPTION);
		}
		assert.equal(settingsCalls(), 1);
	} finally {
		restore();
	}
	// a UI session never reads them for this purpose
	const ui = load(["read", "bash"]);
	try {
		must(ui.handlers.session_start, "session_start")({}, { hasUI: true });
		must(ui.handlers.before_provider_request, "before_provider_request")(
			{ payload: bashTools() },
			{ hasUI: true, ...AN },
		);
		assert.equal(ui.settingsCalls(), 0);
	} finally {
		ui.restore();
	}
});

test("H9: the top-level headless run leaves process.env alone (children inherit it)", () => {
	const { handlers, restore } = load(["read", "bash"]);
	try {
		must(handlers.session_start, "session_start")({}, { hasUI: false });
		const before = { ...process.env }; // session_start itself sets the terminal-title variable, not the timeouts
		must(handlers.before_provider_request, "before_provider_request")(
			{ payload: bashTools() },
			{ hasUI: false, ...AN },
		);
		assert.deepEqual({ ...process.env }, before);
		assert.equal(process.env.BASH_DEFAULT_TIMEOUT_MS, undefined);
		assert.equal(process.env.BASH_MAX_TIMEOUT_MS, undefined);
	} finally {
		restore();
	}
});
