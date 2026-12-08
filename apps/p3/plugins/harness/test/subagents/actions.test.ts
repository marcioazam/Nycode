// The subagents' part on a worker, its actions (`harnessed`: the harness plugin beside stand-ins and a scripted
// login): configure sets a subagent's model, thinking level and tools for its later work, two partial configurations
// in one round taken both; the tool refuses what it cannot do and writes nothing then; a subagent's tools are the
// agent's taken again with each message, never `main` ones, never one the agent lacks; stop and archive are bound to
// the generation they end, also against a send in one round; the session's subagents show in every top-level branch;
// the models listed are those with credentials, each by a name spawn takes.

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
	allow,
	constant,
	BACKGROUND_CONTEXT as context,
	defineFacet,
	type JsonValue,
	type Watchable,
} from "@nycode/p3/v1";
import { configure, fauxProvider } from "@nycode/p3/v1/worker";
import { FAUX_MODEL, FAUX_PROVIDER, FauxRequests, keyOf } from "../../../../test/plugins/faux-login/contract.ts";
import fauxWorker from "../../../../test/plugins/faux-login/worker.ts";
import { eventually } from "../../../../test/until.ts";
import { type LoginDefinitions, SessionModels } from "../../../providers/contract.ts";
import { LoginKind } from "../../../providers/kind.ts";
import providersWorker from "../../../providers/worker.ts";
import { SESSION } from "../../../things/test/part.ts";
import { Subagents } from "../../roster.ts";
import { subagentsPart } from "../../subagents.ts";
import {
	calls,
	coding,
	type Extra,
	type Holding,
	harnessed,
	login,
	other,
	runs,
	SENDER,
	type Step,
	says,
	sessionRow,
	subagents,
} from "../stubs.ts";
import {
	adopt,
	blocking,
	folder,
	on,
	reported,
	requests,
	seen,
	spawn,
	start,
	started,
	statuses,
	testTool,
} from "./fixture.ts";

describe("the subagents' part, its actions", () => {
	it("configures a subagent's model, thinking level and tools for its later work", async () => {
		const a = login("a", "faux-a", [
			spawn("@spawn", "one"),
			says("one", "first"),
			on("@configure", "configure", { model: "faux-b/faux-b-model", thinkingLevel: "high", tools: ["read"] }),
			on("@send", "send", { message: "two" }),
			says("", "ok"),
		]);
		const b = login("b", "faux-b", [says("two", "second"), says("", "b")]);
		const { ask } = await start([a, b, coding(), subagents()]);
		await ask("@spawn");
		await reported("[subagent reader answered] first");
		await ask("@configure");
		await ask("@send");
		await reported("[subagent reader answered] second");
		const configured = JSON.parse(seen((last) => last.startsWith('{"name":"reader","working"')));
		assert.deepEqual(configured, {
			name: "reader",
			working: false,
			model: "faux-b-model",
			// Clamped: the faux model has no reasoning.
			thinkingLevel: "off",
			tools: ["read"],
		});
		const [first, second] = [
			requests().find(({ last }) => last === "one"),
			requests().find(({ last }) => last === "two"),
		];
		assert.deepEqual([first?.provider, first?.tools], ["faux-a", ["bash", "edit", "read", "write"]]);
		assert.deepEqual([second?.provider, second?.tools], ["faux-b", ["read"]]);
	});

	it("refuses what it cannot do, and writes nothing then", async () => {
		const script = [
			spawn("@own", "child-task", { tools: ["subagent"] }),
			spawn("@model", "child-task", { model: "faux/model" }),
			spawn("@spawn", "child-task"),
			says("child-task", "child answer"),
			spawn("@again", "another"),
			calls("@nobody", "subagent", { action: "send", name: "nobody", message: "hi" }),
			on("@empty", "configure"),
			on("@nameless", "send", { name: undefined, message: "hi" }),
			says("", "ok"),
		];
		const { ask } = await start([login("login", "faux", script), coding(), subagents()]);
		for (const text of ["@own", "@model", "@spawn"]) await ask(text);
		await reported("[subagent reader answered] child answer");
		for (const text of ["@again", "@nobody", "@empty", "@nameless"]) await ask(text);
		const refusals = requests()
			.map(({ last }) => last)
			.filter((last) => last.includes("subagent: "));
		const expected = [
			/you cannot give the tool subagent; you may give: read, write, edit, bash/,
			/no model faux\/model\. Close matches: faux-model\./,
			/reader exists already/,
			/you have no subagent named nobody/,
			/configure takes `model`, `thinkingLevel` or `tools`/,
			/send takes `name`/,
		];
		assert.equal(refusals.length, expected.length, refusals.join(" | "));
		for (const [at, pattern] of expected.entries()) assert.match(refusals[at] ?? "", pattern);
		// The refused spawns started nothing: the one spawn that went through is the only subagent.
		assert.equal(requests().filter(({ last }) => last === "child-task").length, 1);
	});

	it("stops a subagent's work; it stays and takes the next message", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo not stopped"),
			on("@stop", "stop"),
			on("@status", "status"),
			on("@send", "send", { message: "after the stop" }),
			says("after the stop", "back"),
			says("", "ok"),
		];
		const { ask } = await start([login("login", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await started();
		await ask("@stop");
		await ask("@status");
		await ask("@send");
		await reported("[subagent reader answered] back");
		assert.equal((statuses()[0] as { subagents: { working: boolean }[] }).subagents[0]?.working, false);
		// The stopped message was withdrawn by the stop: nothing reported for it, and its tool call never finished.
		assert.ok(
			!requests().some(({ last }) => last.startsWith("[subagent reader failed") || last.includes("not stopped")),
		);
	});

	it("lists the models with credentials, all or those a query matches", async () => {
		const script = [
			calls("@all", "subagent", { action: "models" }),
			calls("@b", "subagent", { action: "models", model: "faux b" }),
			says("", "ok"),
		];
		const { ask } = await start([login("a", "faux-a", script), login("b", "faux-b", [says("", "b")]), subagents()]);
		await ask("@all");
		await ask("@b");
		const listed = requests()
			.filter(({ last }) => last.startsWith('{"models"'))
			.map(({ last }) => (JSON.parse(last) as { models: { model: string }[] }).models.map(({ model }) => model));
		assert.deepEqual(listed, [["faux-a-model", "faux-b-model"], ["faux-b-model"]]);
	});

	it("leaves main tools out of a subagent's, also one given after its spawn", async () => {
		const script = [
			spawn("@spawn", "child-hello"),
			says("child-hello", "hi"),
			on("@send", "send", { message: "use later" }),
			says("use later", "later done"),
			says("", "ok"),
		];
		const held = [login("login", "faux", script), coding(), subagents(), other("test.scoped", "s")];
		const extras: Extra[] = [
			{ kind: "test.scoped", tools: [testTool("test_main", "main")] },
			{ kind: "test.later", tools: [testTool("test_later", "main")] },
		];
		const { ask, control } = await start(held, extras);
		await ask("@spawn");
		await reported("[subagent reader answered] hi");
		assert.deepEqual(requests()[0]?.tools, ["bash", "edit", "read", "subagent", "test_main", "write"]);
		const child = requests().find(({ last }) => last === "child-hello");
		assert.deepEqual(child?.tools, ["bash", "edit", "read", "write"]);
		control.hold([...held, other("test.later", "l")]);
		await ask("@send");
		await reported("[subagent reader answered] later done");
		assert.deepEqual(requests().find(({ last }) => last === "use later")?.tools, ["bash", "edit", "read", "write"]);
	});

	it("gives a subagent the agent's tools again with each message: new ones, none let go of (Opus S1)", async () => {
		const script = [
			spawn("@spawn", "child-hello"),
			says("child-hello", "hi"),
			on("@send", "send", { message: "second message" }),
			says("second message", "second done"),
			says("", "ok"),
		];
		const held = [login("login", "faux", script), coding(), subagents()];
		const { ask, control } = await start(held, [{ kind: "test.later", tools: [testTool("test_plain")] }]);
		await ask("@spawn");
		await reported("[subagent reader answered] hi");
		// The coding tools let go of, a plain tool given.
		control.hold([held[0]!, held[2]!, other("test.later", "l")]);
		await ask("@send");
		await reported("[subagent reader answered] second done");
		assert.deepEqual(requests().find(({ last }) => last === "second message")?.tools, ["test_plain"]);
	});

	it("gives a default subagent only the agent's tools, also from a selection (Astra, must 1)", async () => {
		const script = [spawn("@spawn", "child"), says("child", "done"), says("", "ok")];
		const { ask, harness } = await start(
			[login("a", "faux", script), subagents(), other("test.labels", "labels")],
			[{ kind: "test.labels", tools: [testTool("red_label"), testTool("blue_label")] }],
		);
		const open = await harness();
		const parent = await open.durable.root(context);
		const keep = (await parent.agent(context)).tools.filter((t) => t.name === "subagent" || t.name === "red_label");
		await open.durable.commit((tx) => configure(tx, parent.id, { tools: keep }), context);
		await ask("@spawn");
		await reported("[subagent reader answered] done");
		assert.deepEqual(requests().find((r) => r.last === "@spawn")?.tools, ["red_label", "subagent"]);
		assert.deepEqual(requests().find((r) => r.last === "child")?.tools, ["red_label"]);
	});

	it("takes two partial configurations in one model round both (Astra, must 4)", async () => {
		const model = "faux-b/faux-b-model";
		const script = [
			spawn("@spawn", "initial"),
			says("initial", "done"),
			{
				when: "@both",
				reply: [...on("", "configure", { model }).reply, ...on("", "configure", { tools: ["read"] }).reply],
			},
			on("@status", "status"),
			says("", "ok"),
		];
		const { ask } = await start([
			login("a", "faux-a", script),
			login("b", "faux-b", [says("", "b")]),
			coding(),
			subagents(),
		]);
		await ask("@spawn");
		await reported("[subagent reader answered] done");
		await ask("@both");
		await ask("@status");
		const [
			{
				subagents: [reader],
			},
		] = statuses() as [{ subagents: [{ model: string; tools: string[] }] }];
		assert.deepEqual({ model: reader.model, tools: reader.tools }, { model: "faux-b-model", tools: ["read"] });
	});

	it("gives a running subagent's next step its new model and tools (Astra, round 1 of the port)", async () => {
		const script = [
			spawn("@spawn", "start slow"),
			runs("start slow", "touch started; until [ -e gate ]; do sleep 0.02; done; echo continued"),
			on("@change", "configure", { model: "faux-b/faux-b-model", tools: [] }),
			says("", "ok"),
		];
		const { ask } = await start([
			login("a", "faux-a", script),
			login("b", "faux-b", [says("continued", "done")]),
			coding(),
			subagents(),
		]);
		await ask("@spawn");
		await started();
		await ask("@change");
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] done");
		const next = requests().find((r) => r.last.trim() === "continued");
		assert.deepEqual([next?.provider, next?.tools], ["faux-b", []]);
	});

	it("never leaves an archived subagent running after a send and an archive in one round (Astra, must 2)", async () => {
		const script = [
			spawn("@spawn", "first task"),
			says("first task", "ready"),
			{ when: "@both", reply: [...on("", "send", { message: "second task" }).reply, ...on("", "archive").reply] },
			runs("second task", "touch started; until [ -e gate ]; do sleep 0.02; done"),
			on("@status", "status"),
			says("", "ok"),
		];
		const { ask } = await start([login("a", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await reported("[subagent reader answered] ready");
		await ask("@both");
		await ask("@status");
		const [
			{
				subagents: [reader],
			},
		] = statuses() as [{ subagents: [{ working: boolean; archived?: true }] }];
		assert.ok(!reader.archived || !reader.working, JSON.stringify(reader));
	});

	it("shows the session's subagents in every top-level branch (Astra, round 1 of the port)", async () => {
		const script = [
			spawn("@spawn", "child-task"),
			says("child-task", "ready"),
			calls("@all", "subagent", { action: "status" }),
			says("", "ok"),
		];
		const { ask, harness } = await start([login("a", "faux", script), subagents()]);
		await ask("@spawn");
		await reported("[subagent reader answered] ready");
		const open = await harness();
		const root = await open.durable.root(context);
		const entry = (await root.entries({}, 1, undefined, context)).items[0]!;
		const branch = await root.fork(entry.id, { ownership: { kind: "ownerless" } }, context);
		await open.submit(String(branch.id), { text: "@all", requestId: "branch", author: SENDER }, context);
		await branch.waitForIdle(context);
		const [{ subagents: children }] = statuses() as [{ subagents: { name: string }[] }];
		assert.deepEqual(
			children.map((c) => c.name),
			["reader"],
		);
	});

	it("refuses a second reader from a duplicate spawn in one round and from an archived name (Astra)", async () => {
		const duplicate = { when: "@two", reply: [...spawn("", "work one").reply, ...spawn("", "work two").reply] };
		const script = [
			duplicate,
			says("work one", "done"),
			says("work two", "done"),
			on("@archive", "archive"),
			spawn("@reuse", "work three"),
			says("", "ok"),
		];
		const { ask } = await start([login("a", "faux", script), subagents()]);
		await ask("@two");
		await reported("[subagent reader answered] done");
		await ask("@archive");
		await ask("@reuse");
		assert.equal(requests().filter((r) => ["work one", "work two", "work three"].includes(r.last)).length, 1);
		assert.match(requests().at(-1)?.last ?? "", /reader exists already/);
	});

	it("shows the thinking level the model runs at (Astra, round 1 of the port)", async () => {
		const script = [
			spawn("@spawn", "child-task", { thinkingLevel: "max" }),
			says("child-task", "done"),
			on("@named", "status"),
			says("", "ok"),
		];
		// The faux login's model has no reasoning: only off.
		const { ask } = await start([login("a", "faux", script), subagents()]);
		await ask("@spawn");
		await reported("[subagent reader answered] done");
		await ask("@named");
		const [
			{
				subagents: [reader],
			},
		] = statuses() as [{ subagents: [{ thinkingLevel: string }] }];
		assert.equal(reader.thinkingLevel, "off");
	});

	it("finishes an archive's stop when the agent is stopped during it (Astra, port round 4)", async () => {
		const block = blocking();
		const script = [
			spawn("@spawn", "old run"),
			calls("old run", "block", {}),
			on("@archive", "archive"),
			on("@again", "send", { message: "after the stop" }),
			says("after the stop", "after answer"),
			says("", "ok"),
		];
		const { ask, harness } = await start(
			[login("a", "faux", script), subagents(), other("test.block", "b")],
			[{ kind: "test.block", tools: [block.tool] }],
		);
		const open = await harness();
		await ask("@spawn");
		await block.reached.promise;
		const root = await open.durable.root(context);
		await open.submit(undefined, { text: "@archive", requestId: "archive", author: SENDER }, context);
		await block.aborted.promise;
		// The agent is stopped while the archive waits for its stopper: the stop still finishes.
		await root.abort(context);
		block.release.resolve();
		await eventually(
			async () => (await open.durable.snapshot(Subagents, context))?.agents.reader?.stopping,
			(stopping) => stopping === undefined,
		);
		await ask("@again");
		await reported("[subagent reader answered] after answer");
	});

	it("reuses a pending stop's stopper for a second archive, so one stopper decides and clears (Astra, port round 5)", async () => {
		// The subagents' tool as the agent's call runs it, over a stand-in of the commits and the waits it makes.
		const tool = subagentsPart.part([subagents().held], SESSION).extension?.tools?.[0];
		assert.ok(tool !== undefined);
		const reader = { conversationId: 2, generation: 1, reported: [], reportedTo: [], followUps: [] } as {
			generation: number;
			stopping?: number;
			archived?: true;
		};
		const created: unknown[] = [];
		const waited: number[] = [];
		const tx = {
			doc: async () => ({ agents: { reader } }),
			createTask: async (_task: unknown, input: unknown) => created.push(input) + 40,
		};
		const api = {
			conversationId: 1,
			commit: async (change: (tx: unknown) => unknown) => change(tx),
			waitForTask: async (id: number) => void waited.push(id),
		};
		const archive = () => tool.execute({ action: "archive", name: "reader" } as never, api as never, context);
		await archive();
		// The first stopper is still pending (its wait here ended early): a second archive takes it over.
		await archive();
		assert.deepEqual(
			[created.length, waited, reader.stopping, reader.generation, reader.archived],
			[1, [41, 41], 41, 3, true],
		);
	});

	it("names a model two real logins of one provider offer by its login, one only one offers by its id", async () => {
		// Opus, check of the port's explainer: a login's provider is `<provider>~<login thing>` (ERNDL-705).
		const one = [
			calls("@models", "subagent", { action: "models" }),
			spawn("@ambiguous", "child", { model: `${FAUX_PROVIDER}/${FAUX_MODEL}` }),
			spawn("@spawn", "child", { model: `two/${FAUX_MODEL}` }),
			on("@status", "status"),
			says("", "ok"),
		];
		const two = [says("child", "from two"), says("", "ok two")];
		const { ask, lasts } = await withLogins([realLogin("one", one), realLogin("two", two), subagents()]);
		for (const text of ["@models", "@ambiguous", "@spawn"]) await ask(text);
		await eventually(lasts, (all) => all.includes("[subagent reader answered] from two"));
		await ask("@status");
		const all = await lasts();
		assert.deepEqual(listedOf(all), [
			[`one/${FAUX_MODEL}`, FAUX_PROVIDER, "one"],
			["faux-solo", FAUX_PROVIDER, "one"],
			[`two/${FAUX_MODEL}`, FAUX_PROVIDER, "two"],
		]);
		assert.ok(
			all.some((last) =>
				last.includes(`names more than one model; name one: one/${FAUX_MODEL}, two/${FAUX_MODEL}.`),
			),
			all.join(" | "),
		);
		assert.deepEqual(modelsOf(all), { reader: `two/${FAUX_MODEL}` });
	});

	it("lists every model by a name spawn takes: a provider's own model beside two logins of it (Astra, port 5)", async () => {
		// The provider's own `faux/faux-model` is also the logins' `<provider>/<model id>`: its reference names it.
		const names = [`one/${FAUX_MODEL}`, "faux-solo", `two/${FAUX_MODEL}`, `${FAUX_PROVIDER}/${FAUX_MODEL}`];
		const script = [
			calls("@models", "subagent", { action: "models" }),
			calls("@ambiguous", "subagent", { action: "spawn", name: "any", message: "work", model: FAUX_MODEL }),
			...names.map((model, at) =>
				calls(`@spawn-${at}`, "subagent", { action: "spawn", name: `s${at}`, message: "work", model }),
			),
			on("@status", "status", { name: undefined }),
			says("", "ok"),
		];
		const held = [realLogin("one", script), realLogin("two", script), login("own", FAUX_PROVIDER, script)];
		const { ask, lasts } = await withLogins([...held, subagents()]);
		await ask("@models");
		await ask("@ambiguous");
		for (const at of names.keys()) await ask(`@spawn-${at}`);
		await ask("@status");
		const all = await lasts();
		assert.deepEqual(listedOf(all), [
			[`one/${FAUX_MODEL}`, FAUX_PROVIDER, "one"],
			["faux-solo", FAUX_PROVIDER, "one"],
			[`two/${FAUX_MODEL}`, FAUX_PROVIDER, "two"],
			[`${FAUX_PROVIDER}/${FAUX_MODEL}`, FAUX_PROVIDER, undefined],
		]);
		const ambiguous = `names more than one model; name one: one/${FAUX_MODEL}, two/${FAUX_MODEL}, faux/${FAUX_MODEL}.`;
		assert.ok(
			all.some((last) => last.includes(ambiguous)),
			all.join(" | "),
		);
		assert.deepEqual(modelsOf(all), Object.fromEntries(names.map((model, at) => [`s${at}`, model])));
	});

	/**
	 * Loads the harness with the real providers worker over `held` (real logins: `realLogin`), whose session's catalog
	 * has login `one` offering `faux-model` and `faux-solo` and login `two` offering `faux-model`; `lasts` are the
	 * texts the faux provider and the scripted logins got last, in that order.
	 */
	async function withLogins(held: Holding[]) {
		const both = fauxProvider({ provider: FAUX_PROVIDER, api: "faux", models: [{ id: FAUX_MODEL }] }).models;
		const solo = fauxProvider({ provider: FAUX_PROVIDER, api: "faux", models: [{ id: "faux-solo" }] }).models;
		const catalog: LoginDefinitions[] = [
			{ login: "one", models: [...both, ...solo] },
			{ login: "two", models: [...both] },
		];
		const models = defineFacet((host) =>
			host.serve(
				SessionModels,
				() => ({
					complete: constant(true),
					models: constant([]),
					// nycode-ai's definitions are JSON: the catalog as the member types it.
					catalog: () => constant(catalog as unknown as JsonValue) as unknown as Watchable<LoginDefinitions[]>,
				}),
				{ admit: () => constant(allow({ granted: ["worker" as const] })) },
			),
		);
		const harness = await harnessed(sessionRow("s1", folder), held, context, [], {
			stubs: [
				{ name: "p3-providers", facet: providersWorker },
				{ name: "p3-test-faux-login", facet: fauxWorker },
			],
			server: [{ name: "p3-test-models", facet: models }],
		});
		adopt(harness);
		const lasts = async () => [
			...(await harness.t.host.get(FauxRequests, { session: "s1" }, context)).requests.value.map(({ last }) => last),
			...harness.control.requests.map(({ last }) => last),
		];
		return { ask: harness.ask, lasts };
	}
});

function listedOf(lasts: readonly string[]) {
	const listed = lasts.find((last) => last.startsWith('{"models"'));
	assert.ok(listed !== undefined, lasts.join(" | "));
	const { models } = JSON.parse(listed) as { models: { model: string; provider: string; login?: string }[] };
	return models.map(({ model, provider, login }) => [model, provider, login]);
}

/** Each subagent's model as the last `status` answer among `lasts` shows it, by name. */
function modelsOf(lasts: readonly string[]): Record<string, string> {
	const status = lasts.findLast((last) => last.startsWith('{"subagents"'));
	assert.ok(status !== undefined, lasts.join(" | "));
	const { subagents } = JSON.parse(status) as { subagents: { name: string; model: string }[] };
	return Object.fromEntries(subagents.map(({ name, model }) => [name, model]));
}

/** A real login `thing` of the faux provider for the providers worker, answering from `script` (its credential). */
function realLogin(thing: string, script: Step[]): Holding {
	// The providers part reads a held login's `login` and `authorize` only.
	const ref = {
		login: constant({ provider: FAUX_PROVIDER, providerName: thing }),
		authorize: async () => ({ auth: { apiKey: keyOf(script) } }),
	};
	return {
		kind: LoginKind.name,
		held: { workspace: "s1", thing, depth: 0, ref } as unknown as Holding["held"],
	};
}
