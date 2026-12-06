// The things kinds's serving's slice of the mutation check (`../../mutations.ts`; testing.md rule 9).

import type { Mutation } from "../../../../../test/mutate.ts";

const T = "plugins/things";

/** The page hooks' browser tests (ERNDL-1271, moved there from ERNDL-1244): run with `P4_BROWSER_TESTS=1`. */
const HOOKS = {
	page: `${T}/test/kinds/serving/thing-page.test.ts`,
	names: `${T}/test/page/texts/names.test.ts`,
	texts: `${T}/test/page/texts/texts.test.ts`,
	action: `${T}/test/contract.web.test.ts`,
	events: "test/web/web.test.ts",
	signedOut: "test/web/page-storage.test.ts",
	rows: "plugins/notes/test/notes-view.test.ts",
};

/** The mutations of the things kinds's serving, one per rule or fix. */
export const MUTATIONS: readonly Mutation[] = [
	{
		rule: "ERNDL-1346 s1: a kind's own mappings beside every interface version's members (types)",
		file: `${T}/kinds/serving/thing-server.ts`,
		find: "\t? keyof S | keyof Me | keyof NonNullable<E>",
		replace: "\t? keyof S",
		tests: [`${T}/test/kinds/interface/interface-accepts.test.ts`],
		types: true,
	},
	{
		rule: "ERNDL-1346 s4: a kind's served versions are its bindable ones (a refused version isn't)",
		file: `${T}/kinds/serving/thing-server.ts`,
		find: "served: servedOf(served.bindable),",
		replace: "served: servedOf(Kind.info.versions),",
		tests: [`${T}/test/kinds/interface/thing-as.test.ts`],
	},
	{
		rule: "ERNDL-1346 s4: a kind its owner contradicts isn't listed as implementing",
		file: `${T}/kinds/serving/kinds-view.ts`,
		find: "implements: implementedName(info.interface, owners),",
		replace: 'implements: info.interface?.name ?? "",',
		tests: [`${T}/test/kinds/interface/thing-as.test.ts`],
	},
	{
		rule: "ERNDL-1346 s4: a load-time interface report is told once per pair of registrations",
		file: `${T}/kinds/serving/thing-interface.ts`,
		find: "if (seen.has(owner)) continue;",
		replace: "",
		tests: [`${T}/test/kinds/interface/thing-as.test.ts`],
	},
	{
		rule: "ERNDL-1346 s4: an interface's group heading is its owner's only",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: "return headings.get(name)?.find(({ plugin }) => plugin === owner)?.value;",
		replace: "return headings.get(name)?.[0]?.value;",
		tests: [`${T}/test/kinds/serving/thing-page.test.ts`],
	},
	{
		rule: "ERNDL-1346 s4: a kind registers on the worker without a part",
		file: `${T}/kinds/serving/thing-harness.ts`,
		find: "collect(self, ThingHarnessParts, [part === undefined ? entry : { ...entry, part: part as KindPart }]);",
		replace: "if (part !== undefined) collect(self, ThingHarnessParts, [{ ...entry, part: part as KindPart }]);",
		tests: [`${T}/test/kinds/serving/thing-harness.test.ts`],
	},
	{
		rule: "ERNDL-1346 s4: a kind registers on the page without its look",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: "collect(self, ThingPages, [{ kind: Kind.name, info: Kind.info, views: [] }]);",
		replace: "",
		tests: [`${T}/test/kinds/serving/thing-page.test.ts`],
	},
	{
		rule: "ERNDL-1249: workspacePage keeps the kind's fixed things' line (in a browser)",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: "\t\t...(fixedLine === undefined ? {} : { fixedLine }),\n",
		replace: "",
		tests: [`${T}/test/page/components/settings-view.test.ts`],
	},
	{
		rule: "ERNDL-1271 moved-in: a kind's view draws nothing while its thing loads",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: 'case "loading":\n\t\t\t\treturn null;\n\t\t\tcase "denied":\n\t\t\tcase "refused":',
		replace:
			'case "loading":\n\t\t\t\treturn createElement("p", { role: "status" });\n\t\t\tcase "denied":\n\t\t\tcase "refused":',
		tests: [HOOKS.page],
		fails: "nothing drawn while the thing loads",
	},
	{
		rule: "ERNDL-1271 moved-in: a kind's view says the denial's message when denied",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: 'return createElement("p", { role: "status" }, errorText(held.error));',
		replace: 'return createElement("p", { role: "status" });',
		tests: [HOOKS.page],
		fails: "denied: notGiven's text drawn",
	},
	{
		rule: "ERNDL-1271 moved-in: a kind's view gets the live reference when ready",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: "return createElement(View, { workspace, thing, ref: held.ref, route });\n\t\t}\n\t};\n}\n\n/** A kind's Settings part",
		replace:
			"return createElement(View, { workspace, thing, ref: undefined as never, route });\n\t\t}\n\t};\n}\n\n/** A kind's Settings part",
		tests: [HOOKS.page],
		fails: '[data-bell][data-rings=\\"0\\"]',
	},
	{
		rule: "ERNDL-1271 moved-in: a hold stays ready while it loads again after it was live",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: 'if (live !== undefined) return { kind: "ready", ref, state };',
		replace: "",
		tests: [HOOKS.page],
		fails: "the view stayed up while it loaded again",
	},
	{
		rule: "ERNDL-1271 moved-in: useThing and useWorkspace answer a denial as denied",
		file: `${T}/kinds/serving/thing-page.ts`,
		find: 'return { kind: "denied", error: state.cause.error };',
		replace: "return LOADING;",
		tests: [HOOKS.page],
		fails: '=\\"denied\\"]',
	},
];
