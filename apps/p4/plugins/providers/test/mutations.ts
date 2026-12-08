// The mutation check (testing.md rule 9; `test/mutate.ts`) for the providers plugin's rules, the harness's
// interface-wide parts and readiness, and the things layer's `model` requirement. Run by hand (through `heavy.sh
// test`), not by `npm test`:
//   node --conditions=source --disable-warning=ExperimentalWarning plugins/providers/test/mutations.ts [--rule=<rule>...]

import { type Mutation, mutate } from "../../../test/mutate.ts";

const P = "plugins/providers";
const PARTS = [
	"plugins/harness/test/parts/agent-parts/installs.test.ts",
	"plugins/harness/test/parts/agent-parts/effects.test.ts",
	"plugins/harness/test/parts/agent-parts/readiness.test.ts",
];
const RUNTIME = [
	"plugins/harness/test/runtime/runtime/start.test.ts",
	"plugins/harness/test/runtime/runtime/work.test.ts",
	"plugins/harness/test/runtime/runtime/end.test.ts",
	"plugins/harness/test/runtime/runtime/readiness.test.ts",
	"plugins/harness/test/runtime/runtime/models.test.ts",
];

const MUTATIONS: readonly Mutation[] = [
	{
		rule: "an attempt of another flow makes nothing",
		file: `${P}/model-provider/model-provider.ts`,
		find: "if (found.flow !== flow) {",
		replace: "if (false) {",
		tests: [`${P}/test/model-provider/model-provider.test.ts`],
	},
	{
		rule: "an attempt is adopted once",
		file: `${P}/credentials/credential-sign-ins.ts`,
		find: "drop(id);\n\t\t\t\t\t\treturn { flow: found.flow, credential: found.credential };",
		replace: "return { flow: found.flow, credential: found.credential };",
		tests: [`${P}/test/model-provider/model-provider.test.ts`],
	},
	{
		rule: "a failed refresh refuses at once for a while",
		file: `${P}/model-provider/model-provider-store.ts`,
		find: "return failedAt > 0 && Date.now() - failedAt < RETRY_AFTER_MS;",
		replace: "return false;",
		tests: [`${P}/test/model-provider/model-provider-store.test.ts`],
	},

	{
		rule: "no provider text in the log",
		file: `${P}/model-provider/model-provider-store.ts`,
		find: "its request auth failed`, nameOf(error), ctx);",
		replace: "its request auth failed`, error, ctx);",
		tests: [`${P}/test/model-provider/model-provider-store.test.ts`],
	},
	{
		rule: "nearest last",
		file: `${P}/models/session-models.ts`,
		find: ".sort(([a, one], [b, other]) => other.depth - one.depth ||",
		replace: ".sort(([a, one], [b, other]) => one.depth - other.depth ||",
		tests: [`${P}/test/server/session-models.test.ts`],
	},
	{
		rule: "only the session's own worker and the server get definitions",
		file: `${P}/models/session-models.ts`,
		find: "(answer === null ? NOT_LET_IN : READER)",
		replace: "(answer === null ? NOT_LET_IN : WORKER)",
		tests: [`${P}/test/server/session-models.test.ts`],
	},
	{
		rule: "a request carries nycode-ai's provider id",
		file: `${P}/models/held-provider.ts`,
		find: "baseUrl: model.baseUrl, provider: provider.id });",
		replace: "baseUrl: model.baseUrl });",
		tests: [`${P}/test/worker/models-in-use.test.ts`],
	},
	{
		rule: "a provider only for a held model provider with Use",
		file: `${P}/worker.ts`,
		find: 'held.granted.has("use") && code.value.has(held.kind)',
		replace: "code.value.has(held.kind)",
		tests: [`${P}/test/worker/worker.test.ts`],
	},
	{
		rule: "a request keeps the account's endpoint",
		file: `${P}/models/held-provider.ts`,
		find: "baseUrl: model.baseUrl, ",
		replace: "",
		tests: [`${P}/test/worker/held-provider.test.ts`],
	},
	{
		rule: "a model in use stays defined while it is fetched again",
		file: `${P}/models/models-in-use.ts`,
		find: "this.#fetch(held, thing, state, model);",
		replace: "changed = state.definitions.delete(model) || changed;\n\t\t\tthis.#fetch(held, thing, state, model);",
		tests: [`${P}/test/worker/models-in-use.test.ts`],
	},
	{
		rule: "a model its rows no longer offer is dropped",
		file: `${P}/models/models-in-use.ts`,
		find: "changed = state.definitions.delete(model) || changed;",
		replace: "",
		tests: [`${P}/test/worker/models-in-use.test.ts`],
	},
	{
		rule: "a late definition counts only for the state and rows it was fetched for",
		file: `${P}/models/models-in-use.ts`,
		find: "this.#held === held && this.#states.get(thing) === state && state.fetching.get(model) === rows;",
		replace: "true;",
		tests: [`${P}/test/worker/models-in-use.test.ts`],
	},

	{
		rule: "a part's readiness is asked again for other settings",
		file: "plugins/harness/parts/agent-parts.ts",
		find: "if (before !== undefined && before.settings === settings) return before.done;",
		replace: "if (before !== undefined) return before.done;",
		tests: [...PARTS, ...RUNTIME, `${P}/test/end-to-end.test.ts`],
	},

	{
		rule: "only the server's refusal marks a model refused",
		file: `${P}/models/models-in-use.ts`,
		find: "if (error instanceof PluginError && error.code === NOT_OFFERED) {",
		replace: "if (true) {",
		tests: [`${P}/test/worker/models-in-use.test.ts`],
	},
	{
		rule: "a model requirement refuses a model no longer offered",
		file: "plugins/things/kinds/make/requires.ts",
		find: "if (!(await offered(workspace, model, context))) {",
		replace: "if (false) {",
		tests: ["plugins/things/test/kinds/make/requires.test.ts"],
	},
	{
		rule: "a model requirement asks for the model, not only its provider",
		file: "plugins/things/kinds/make/model-offered.ts",
		find: "const offered = rows.value.some(({ id }) => id === model.model);",
		replace: "const offered = true;",
		tests: ["plugins/things/test/kinds/make/requires.test.ts"],
	},
	{
		rule: "a cancelled sign-in holds up no later one",
		file: `${P}/credentials/credential-sign-ins.ts`,
		find: "current.end();\n\t\t\t\t\t\t\tcurrent = undefined;",
		replace: "current.end();\n\t\t\t\t\t\t\tawait current.done;",
		tests: [`${P}/test/credentials/credential-sign-ins.test.ts`],
	},
	{
		rule: "the page keeps only the current references' rows",
		file: `${P}/contract/contract.web.ts`,
		find: "return new Map([...before].filter(([ref]) => current.has(ref)));",
		replace: "return before;",
		tests: [`${P}/test/contract.web.test.ts`],
	},
	{
		rule: "the search folds as names are",
		file: `${P}/models/search.ts`,
		find: '.normalize("NFKD")',
		replace: "",
		tests: [`${P}/test/server/search.test.ts`],
	},
	{
		rule: "every word of a search matches",
		file: `${P}/models/search.ts`,
		find: "return words.every((word) =>",
		replace: "return words.some((word) =>",
		tests: [`${P}/test/server/search.test.ts`],
	},
	{
		rule: "an account has its account's models only",
		file: `${P}/model-provider/model-provider-account.ts`,
		find: "if (has !== undefined && !has.has(model.id)) continue;",
		replace: "",
		tests: [`${P}/test/model-provider/model-provider-account.test.ts`],
	},
	{
		rule: "an account is of its kind's provider only",
		file: `${P}/model-provider/model-provider-account.ts`,
		find: "found.provider !== provider || ",
		replace: "",
		tests: [`${P}/test/model-provider/model-provider-account.test.ts`],
	},
	{
		rule: "a failed provider load is tried again",
		file: `${P}/server.ts`,
		find: "if (loaded === loading) loaded = undefined;",
		replace: "",
		tests: [`${P}/test/server/server.test.ts`],
	},
	{
		rule: "a sign-in cancelled while its provider loads starts no login",
		file: `${P}/credentials/credential-flows.ts`,
		find: "interaction.signal.throwIfAborted();\n\t\t\tlet credential",
		replace: "let credential",
		tests: [`${P}/test/credentials/credential-flows.test.ts`],
	},
	{
		rule: "a provider's models are shared by its accounts",
		file: `${P}/model-provider/model-provider-account.ts`,
		find: "SHIPPED.set(type, loading);",
		replace: "",
		tests: [`${P}/test/model-provider/model-provider-account.test.ts`],
	},
	{
		rule: "a provider's shared models go with its entry",
		file: `${P}/model-provider/model-provider-account.ts`,
		find: "new WeakMap<ModelProviderType, Promise<Shipped>>()",
		replace: "new Map<ModelProviderType, Promise<Shipped>>()",
		tests: [`${P}/test/model-provider/model-provider-account.test.ts`],
	},
	{
		rule: "an interface part gets the things implementing its interface only",
		file: "plugins/harness/parts/agent-parts.ts",
		find: "if (held.implements === name) found.push(held);",
		replace: "found.push(held);",
		tests: PARTS,
	},
	{
		rule: "an interface part's things farthest first",
		file: "plugins/harness/parts/agent-parts.ts",
		find: "return found.sort((a, b) => b.depth - a.depth ||",
		replace: "return found.sort((a, b) => a.depth - b.depth ||",
		tests: PARTS,
	},
];

await mutate(MUTATIONS);
