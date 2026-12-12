// Ported from the pre-migration harness: extensions/headless-lean/index.test.ts (node:test -> vitest); env names are NYCODE_*.
// The floor contract file is read from getAgentDir() (NYCODE_CODING_AGENT_DIR here).
import assert from "node:assert/strict";
import { test } from "vitest";
import {
	dropUnused,
	HEADLESS_PROMPT,
	headlessFloor,
	headlessTools,
	isTopLevelHeadless,
	NO_PLAN_MODE,
	NO_UI_QUESTION,
	rewriteResult,
	splitCwd,
} from "../../../src/extensions/headless-lean/index.ts";
import {
	AN,
	BIG,
	CC,
	FLOOR,
	floorPayload,
	IDENTITY,
	load,
	must,
	REAL,
	run,
	SKILLS,
	type Sys,
	withConfig,
} from "./helpers.ts";

const prompt = (cwd: string) => `rules\n</skills>\n\n<cwd>\n${cwd}\n</cwd>\n\n<mcp_servers>\n- a\n</mcp_servers>`;
const oauth = (cwd: string) => ({
	model: "m",
	system: [
		{ type: "text", text: IDENTITY, cache_control: { ...CC } },
		{ type: "text", text: prompt(cwd), cache_control: { ...CC } },
	],
	tools: [{ name: "read", cache_control: { ...CC } }],
	messages: [
		{
			role: "user",
			content: [{ type: "text", text: "oi", cache_control: { ...CC } }],
		},
	],
});
const single = (cwd: string) => ({
	system: [{ type: "text", text: prompt(cwd), cache_control: { ...CC } }],
	messages: [],
});
const marks = (v: unknown) => JSON.stringify(v).split('"cache_control"').length - 1;

for (const [name, make, nStatic] of [
	["OAuth (2 blocos)", oauth, 2],
	["um bloco", single, 1],
] as const) {
	test(`splitCwd ${name}: prefixo em cache idêntico entre dois cwd, <cwd> num bloco final sem marcador`, () => {
		const before = marks(make("/a/one"));
		const pair = ["/a/one", "/b/two/three"].map((cwd) => splitCwd(make(cwd)) as Sys);
		const a = must(pair[0], "a");
		const b = must(pair[1], "b");
		assert.equal(a.system.length, nStatic + 1);
		assert.deepEqual(a.system.slice(0, nStatic), b.system.slice(0, nStatic));
		assert.equal(JSON.stringify(a.system.slice(0, nStatic)), JSON.stringify(b.system.slice(0, nStatic)));
		for (const blk of a.system.slice(0, nStatic)) assert.deepEqual(blk.cache_control, CC);
		assert.equal(
			must(a.system[nStatic - 1], "system block").text,
			"rules\n</skills>\n\n<mcp_servers>\n- a\n</mcp_servers>",
		);
		assert.deepEqual(must(a.system[nStatic], "system block"), {
			type: "text",
			text: "<cwd>\n/a/one\n</cwd>",
		});
		assert.deepEqual(must(b.system[nStatic], "system block"), {
			type: "text",
			text: "<cwd>\n/b/two/three\n</cwd>",
		});
		assert.equal(marks(a), before);
		assert.ok(marks(a) <= 4);
	});
}

test("splitCwd funciona quando <cwd> é a última seção sem quebra de linha final", () => {
	const tailOnly = (cwd: string) => ({
		system: [{ type: "text", text: `rules\n</skills>\n\n<cwd>\n${cwd}\n</cwd>`, cache_control: { ...CC } }],
		messages: [],
	});
	const tailPair = ["/a/one", "/b/two"].map((cwd) => splitCwd(tailOnly(cwd)) as Sys);
	const a = must(tailPair[0], "a");
	const b = must(tailPair[1], "b");
	assert.equal(a.system.length, 2);
	assert.equal(must(a.system[0], "system block").text, "rules\n</skills>");
	assert.deepEqual(must(a.system[0], "system block"), must(b.system[0], "system block"));
	assert.deepEqual(must(a.system[1], "system block"), { type: "text", text: "<cwd>\n/a/one\n</cwd>" });
	assert.deepEqual(must(b.system[1], "system block"), { type: "text", text: "<cwd>\n/b/two\n</cwd>" });

	const trailingNewline = {
		system: [{ type: "text", text: "rules\n\n<cwd>\n/c\n</cwd>\n", cache_control: { ...CC } }],
	};
	const c = splitCwd(trailingNewline) as Sys;
	assert.equal(must(c.system[0], "system block").text, "rules");
	assert.deepEqual(must(c.system[1], "system block"), { type: "text", text: "<cwd>\n/c\n</cwd>" });
});

test("splitCwd não toca tools, messages nem a ordem dos blocos, e é idempotente", () => {
	const p = oauth("/x");
	const out = splitCwd(p) as ReturnType<typeof oauth>;
	assert.deepEqual(out.tools, oauth("/x").tools);
	assert.deepEqual(out.messages, oauth("/x").messages);
	assert.equal(must(out.system[0], "system block").text, IDENTITY);
	assert.equal(splitCwd(out), undefined);
});

test("splitCwd também separa <cwd> quando ele é a última seção do bloco sem quebra de linha final", () => {
	const trailing = {
		system: [{ type: "text", text: "rules\n</skills>\n\n<cwd>\n/work/wt\n</cwd>", cache_control: { ...CC } }],
		messages: [],
	};
	const out = splitCwd(trailing) as Sys;
	assert.equal(out.system.length, 2);
	assert.equal(must(out.system[0], "system block").text, "rules\n</skills>");
	assert.deepEqual(must(out.system[0], "system block").cache_control, CC);
	assert.deepEqual(must(out.system[1], "system block"), { type: "text", text: "<cwd>\n/work/wt\n</cwd>" });
});

test("splitCwd com formato inesperado não faz nada e não lança", () => {
	const log: string[] = [];
	const dbg = (m: string) => log.push(m);
	const noCache = { system: [{ type: "text", text: prompt("/x") }] };
	const cases: unknown[] = [
		null,
		"x",
		7,
		{},
		{ system: prompt("/x") },
		{ system: [null, 3, { type: "image" }] },
		{ system: [{ type: "text", text: "sem cwd", cache_control: CC }] },
		noCache,
	];
	for (const c of cases) {
		const snap = JSON.stringify(c);
		assert.equal(splitCwd(c, dbg), undefined);
		assert.equal(JSON.stringify(c), snap);
	}
	// sem system (continuação de thread) é normal e fica calado; system fora do formato é registrado
	assert.equal(log.length, 4);
	assert.equal(splitCwd({ system: "x" }), undefined);
});

test("headlessTools tira question e monitor sempre, e plan_mode_complete fora do modo plano", () => {
	const active = ["read", "question", "monitor", "plan_mode_complete", "bash", "lsp_hover", "codemode"];
	assert.deepEqual(headlessTools(active, ["node", "nycode", "-p", "Planeje antes de implementar."]), [
		"read",
		"bash",
		"lsp_hover",
		"codemode",
	]);
	for (const argv of [
		["-p", "--plan", "x"],
		["-p", "/plan fazer x"],
		["-p", "/plan"],
	]) {
		assert.deepEqual(headlessTools(active, argv), ["read", "plan_mode_complete", "bash", "lsp_hover", "codemode"]);
	}
	assert.deepEqual(headlessTools(active, ["-p", "/planeta", "--planner"]), ["read", "bash", "lsp_hover", "codemode"]);
});

test("dropUnused tira as ferramentas sem uso em execução sem interface (0 de 2.091 chamadas guardadas)", () => {
	const keep = ["read", "bash", "edit", "write", "web_fetch", "todo", "codemode", "tool_search"];
	const lsp = ["lsp_diagnostics", "lsp_hover", "lsp_definition", "lsp_references", "lsp_symbols"];
	assert.deepEqual(dropUnused([...keep, "subagent", "memory", "run", "task_stop", ...lsp]), keep);
	assert.deepEqual(dropUnused(keep), keep);
});

test("isTopLevelHeadless: sem UI e depth ausente ou 0", () => {
	assert.equal(isTopLevelHeadless(false, undefined), true);
	assert.equal(isTopLevelHeadless(false, "0"), true);
	assert.equal(isTopLevelHeadless(false, "1"), false);
	assert.equal(isTopLevelHeadless(true, undefined), false);
});

test("rewriteResult troca só os dois becos sem saída", () => {
	const t = (text: string) => [{ type: "text", text }];
	assert.equal(rewriteResult("plan_mode_complete", t("Not in plan mode; tool ignored.")), NO_PLAN_MODE);
	assert.equal(
		rewriteResult("question", t("Error: UI not available (running in non-interactive mode)")),
		NO_UI_QUESTION,
	);
	assert.equal(
		rewriteResult("question", t("Qual?\nError: UI not available (running in non-interactive mode)")),
		NO_UI_QUESTION,
	);
	assert.equal(rewriteResult("plan_mode_complete", t("Plan approved.")), undefined);
	assert.equal(rewriteResult("question", t("User selected: a")), undefined);
	assert.equal(rewriteResult("bash", t("Not in plan mode; tool ignored.")), undefined);
	assert.equal(rewriteResult("question", undefined), undefined);
	assert.equal(rewriteResult("question", [null, { type: "image" }]), undefined);
	assert.match(NO_PLAN_MODE, /no approval to wait for/);
	assert.match(NO_PLAN_MODE, /now, in this same turn/);
	assert.match(NO_UI_QUESTION, /ending in "\?"/);
	assert.match(NO_UI_QUESTION, /final reply/);
	assert.match(NO_UI_QUESTION, /without changing any file/);
});

test("sem UI: session_start desativa as duas ferramentas e desliga o título", () => {
	const { handlers, sets, restore } = load(["read", "question", "plan_mode_complete"]);
	try {
		must(handlers.session_start, "session_start")({}, { hasUI: false });
		assert.deepEqual(sets, [["read"]]);
		assert.equal(process.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, "1");
	} finally {
		restore();
	}
});

test("sem UI de topo: session_start tira subagent, memory e lsp_*; NYCODE_HEADLESS_TOOLS=all mantém; com UI nada muda", () => {
	const tools = ["read", "bash", "subagent", "memory", "lsp_hover", "question"];
	const cut = load(tools);
	try {
		must(cut.handlers.session_start, "session_start")({}, { hasUI: false });
		assert.deepEqual(cut.sets, [["read", "bash"]]);
	} finally {
		cut.restore();
	}
	const all = load(tools, { NYCODE_HEADLESS_TOOLS: "all" });
	try {
		must(all.handlers.session_start, "session_start")({}, { hasUI: false });
		assert.deepEqual(all.sets, [["read", "bash", "subagent", "memory", "lsp_hover"]]);
	} finally {
		all.restore();
	}
	const ui = load(tools);
	try {
		must(ui.handlers.session_start, "session_start")({}, { hasUI: true });
		assert.deepEqual(ui.sets, []);
	} finally {
		ui.restore();
	}
	// subagente (depth >= 1) também roda sem UI (`--mode json -p`): mantém memory e lsp_*
	const child = load(tools, { NYCODE_SUBAGENT_DEPTH: "1" });
	try {
		must(child.handlers.session_start, "session_start")({}, { hasUI: false });
		assert.deepEqual(child.sets, [["read", "bash", "subagent", "memory", "lsp_hover"]]);
	} finally {
		child.restore();
	}
});

test("com UI: ferramentas e título intactos; escolha explícita do título vence sem UI", () => {
	const ui = load(["read", "question", "plan_mode_complete"]);
	try {
		must(ui.handlers.session_start, "session_start")({}, { hasUI: true });
		assert.deepEqual(ui.sets, []);
		assert.equal(process.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, undefined);
	} finally {
		ui.restore();
	}
	const keep = load(["read"], { CLAUDE_CODE_DISABLE_TERMINAL_TITLE: "0" });
	try {
		must(keep.handlers.session_start, "session_start")({}, { hasUI: false });
		assert.deepEqual(keep.sets, []);
		assert.equal(process.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE, "0");
	} finally {
		keep.restore();
	}
});

test("tool_result devolve o texto novo em qualquer modo; before_provider_request só no Anthropic", () => {
	const { handlers, restore } = load([]);
	try {
		const ignored = {
			toolName: "plan_mode_complete",
			content: [{ type: "text", text: "Not in plan mode; tool ignored." }],
		};
		assert.deepEqual(must(handlers.tool_result, "tool_result")(ignored, { hasUI: true }), {
			content: [{ type: "text", text: NO_PLAN_MODE }],
		});
		assert.equal(
			must(handlers.tool_result, "tool_result")(
				{ toolName: "read", content: [{ type: "text", text: "x" }] },
				{ hasUI: false },
			),
			undefined,
		);
		assert.equal(
			must(handlers.before_provider_request, "before_provider_request")(
				{ payload: single("/x") },
				{ model: { api: "openai-responses" } },
			),
			undefined,
		);
		const out = must(handlers.before_provider_request, "before_provider_request")(
			{ payload: single("/x") },
			{ model: { api: "anthropic-messages" } },
		) as Sys;
		assert.equal(out.system.length, 2);
		assert.equal(
			(must(handlers.before_provider_request, "before_provider_request")({ payload: single("/x") }, {}) as Sys)
				.system.length,
			2,
		);
	} finally {
		restore();
	}
});

test("sem UI o prompt de sistema ganha o bloco headless uma vez; com UI fica como está", () => {
	const { handlers, restore } = load([]);
	try {
		const out = must(handlers.before_agent_start, "before_agent_start")(
			{ systemPrompt: "base" },
			{ hasUI: false },
		) as { systemPrompt: string };
		assert.equal(out.systemPrompt, `base\n\n${HEADLESS_PROMPT}`);
		assert.match(HEADLESS_PROMPT, /Nobody can reply/);
		assert.match(HEADLESS_PROMPT, /never ask for permission or confirmation to start/);
		assert.match(HEADLESS_PROMPT, /change no file and end with your questions/);
		assert.equal(
			must(handlers.before_agent_start, "before_agent_start")({ systemPrompt: out.systemPrompt }, { hasUI: false }),
			undefined,
		);
		assert.equal(
			must(handlers.before_agent_start, "before_agent_start")({ systemPrompt: "base" }, { hasUI: true }),
			undefined,
		);
	} finally {
		restore();
	}
});

test("sem UI com systemPromptOptions usa addPromptSection sem forceSystemPrompt e limpa skills no topo", () => {
	const makeEvent = (skills: Array<{ name: string }>) => {
		const systemPromptOptions = { sections: {} as Record<string, string>, skills };
		return {
			get systemPrompt() {
				const extra = Object.entries(systemPromptOptions.sections)
					.map(([k, v]) => `<${k}>\n${v}\n</${k}>`)
					.join("\n\n");
				return extra ? `base\n\n${extra}` : "base";
			},
			systemPromptOptions,
		};
	};

	const top = load([]);
	try {
		const ev = makeEvent([{ name: "a" }]);
		const ret = must(top.handlers.before_agent_start, "before_agent_start")(ev, { hasUI: false });
		assert.equal(ret, undefined);
		assert.match(ev.systemPromptOptions.sections.headless ?? "", /Nobody can reply/);
		assert.ok(!ev.systemPromptOptions.sections.headless?.includes("<headless>"));
		assert.deepEqual(ev.systemPromptOptions.skills, []);
	} finally {
		top.restore();
	}

	const child = load([], { NYCODE_SUBAGENT_DEPTH: "1" });
	try {
		const ev = makeEvent([{ name: "a" }]);
		const ret = must(child.handlers.before_agent_start, "before_agent_start")(ev, { hasUI: false });
		assert.equal(ret, undefined);
		assert.ok(ev.systemPromptOptions.sections.headless);
		assert.deepEqual(ev.systemPromptOptions.skills, [{ name: "a" }]);
	} finally {
		child.restore();
	}

	const noFloor = load([], { NYCODE_HEADLESS_FLOOR: "0" });
	try {
		const ev = makeEvent([{ name: "a" }]);
		const ret = must(noFloor.handlers.before_agent_start, "before_agent_start")(ev, { hasUI: false });
		assert.equal(ret, undefined);
		assert.deepEqual(ev.systemPromptOptions.skills, [{ name: "a" }]);
	} finally {
		noFloor.restore();
	}
});

test("NYCODE_HEADLESS_LEAN=0 não registra nada", () => {
	const { handlers, restore } = load([], { NYCODE_HEADLESS_LEAN: "0" });
	try {
		assert.deepEqual(Object.keys(handlers), []);
	} finally {
		restore();
	}
});

// --- item 6: piso de prefixo (contrato curto e sem lista de skills) ---

test("headlessFloor trata o título embarcado `(Nycode)` e o `(nycode)` da 2.0.3 como o título de origem", () => {
	for (const title of ["(Nycode)", "(nycode)"]) {
		const text = REAL().replace("# Working contract (pi)", `# Working contract ${title}`);
		const out = headlessFloor(floorPayload(text), FLOOR) as Sys;
		const body = must(out.system[1], "system block").text;
		assert.ok(
			body.includes(`<project_instructions path="/x/claude-home/CLAUDE.md">\n${FLOOR}\n</project_instructions>`),
			title,
		);
		assert.ok(!body.includes("long rules") && !body.includes("available_skills"), title);
	}
});

test("headlessFloor troca o contrato e tira as skills; resto do prompt intacto", () => {
	const out = headlessFloor(floorPayload(), FLOOR) as Sys;
	assert.equal(
		must(out.system[1], "system block").text,
		`Intro\n\n<project_context>\nProject-specific instructions and guidelines:\n\n<project_instructions path="/x/claude-home/CLAUDE.md">\n${FLOOR}\n</project_instructions>\n\n<project_instructions path="/x/rules/safety.md">\n# Safety\n</project_instructions>\n</project_context>\n\n<cwd>\n/w\n</cwd>\n\n<mcp_servers>\n- a\n</mcp_servers>`,
	);
	assert.equal(must(out.system[0], "system block").text, IDENTITY);
	assert.deepEqual(must(out.system[1], "system block").cache_control, CC);
});

test("headlessFloor: conteúdo com $& não é interpretado como padrão", () => {
	const out = headlessFloor(floorPayload(), "a $& b $1") as Sys;
	assert.match(must(out.system[1], "system block").text, /\na \$& b \$1\n<\/project_instructions>/);
});

test("headlessFloor aplica contrato e skills de forma independente; formato inesperado deixa intacto", () => {
	const log: string[] = [];
	const dbg = (m: string) => log.push(m);
	const noSkills = REAL().replace(`${SKILLS}\n\n`, "");
	const noContract = REAL().replace(BIG, "# Other");

	// Sem <skills> (--no-skills): ainda substitui o contrato
	const onlyContract = headlessFloor(floorPayload(noSkills), FLOOR, dbg) as Sys;
	assert.ok(onlyContract);
	assert.ok(must(onlyContract.system[1], "system block").text.includes(FLOOR));
	assert.ok(!must(onlyContract.system[1], "system block").text.includes(BIG));

	// Sem contrato: ainda remove <skills>
	const onlySkills = headlessFloor(floorPayload(noContract), FLOOR, dbg) as Sys;
	assert.ok(onlySkills);
	assert.ok(must(onlySkills.system[1], "system block").text.includes("# Other"));
	assert.ok(!must(onlySkills.system[1], "system block").text.includes("available_skills"));

	// Contrato vazio: remove só <skills>
	const emptyContract = headlessFloor(floorPayload(), "", dbg) as Sys;
	assert.ok(emptyContract);
	assert.ok(must(emptyContract.system[1], "system block").text.includes(BIG));
	assert.ok(!must(emptyContract.system[1], "system block").text.includes("available_skills"));

	const cases: unknown[] = [null, {}, { system: "x" }, floorPayload("x")];
	for (const c of cases) {
		const snap = JSON.stringify(c);
		assert.equal(headlessFloor(c, FLOOR, dbg), undefined);
		assert.equal(JSON.stringify(c), snap);
	}
	assert.equal(log.length, 2); // sem `system` (continuação de thread) é calado
});

test("sessão headless de topo: contrato curto, sem skills, <cwd> continua no bloco final", () => {
	withConfig(`${FLOOR}\n`, (dir) => {
		for (const depth of [undefined, "0"]) {
			const out = run(
				{ NYCODE_CODING_AGENT_DIR: dir, NYCODE_SUBAGENT_DEPTH: depth },
				{ hasUI: false, ...AN },
			) as Sys;
			const all = out.system.map((b) => b.text).join("\n");
			assert.ok(all.includes(`\n${FLOOR}\n</project_instructions>`));
			assert.ok(!all.includes("# Working contract (pi)\n") && !all.includes("available_skills"));
			assert.equal(out.system.at(-1)?.text, "<cwd>\n/w\n</cwd>");
		}
	});
});

test("piso fica de fora: subagente, interativo, opt-out, arquivo ausente", () => {
	const untouched = (out: unknown) => {
		const all = (out as Sys).system.map((b) => b.text).join("\n");
		assert.ok(all.includes(BIG) && all.includes("available_skills"));
	};
	withConfig(FLOOR, (dir) => {
		untouched(run({ NYCODE_CODING_AGENT_DIR: dir, NYCODE_SUBAGENT_DEPTH: "1" }, { hasUI: false, ...AN }));
		untouched(run({ NYCODE_CODING_AGENT_DIR: dir }, { hasUI: true, ...AN }));
		untouched(run({ NYCODE_CODING_AGENT_DIR: dir, NYCODE_HEADLESS_FLOOR: "0" }, { hasUI: false, ...AN }));
	});
	// sem o arquivo do usuário e sem recursos embarcados (NYCODE_PACKAGE_DIR vazio): nada a trocar
	withConfig(null, (dir) =>
		untouched(run({ NYCODE_CODING_AGENT_DIR: dir, NYCODE_PACKAGE_DIR: dir }, { hasUI: false, ...AN })),
	);
	withConfig(null, (dir) => untouched(run({ NYCODE_PACKAGE_DIR: dir }, { hasUI: false, ...AN }))); // diretório do agente sem o arquivo
	withConfig("", (dir) => untouched(run({ NYCODE_CODING_AGENT_DIR: dir }, { hasUI: false, ...AN })));
});

test("formato inesperado no handler: payload como está, sem lançar", () => {
	withConfig(FLOOR, (dir) => {
		const p = floorPayload("sem nada");
		assert.equal(run({ NYCODE_CODING_AGENT_DIR: dir }, { hasUI: false, ...AN }, p), p);
		assert.equal(must(p.system[1], "system block").text, "sem nada");
	});
});
