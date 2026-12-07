// The mutation check (testing.md rule 9; `test/mutate.ts`) for the things layer's rules and fixes and the notes kind.
// Run by hand (through `heavy.sh test`), not by `npm test`:
//   node --conditions=source --disable-warning=ExperimentalWarning plugins/things/test/mutations.ts [--rule=<rule>...]

import { type Mutation, mutate } from "../../../test/mutate.ts";
import { MUTATIONS as ACCESS } from "./access/mutations.ts";
import { MUTATIONS as KINDS_INTERFACE } from "./kinds/interface/mutations.ts";
import { MUTATIONS as KINDS_MAKE } from "./kinds/make/mutations.ts";
import { MUTATIONS as KINDS } from "./kinds/mutations.ts";
import { MUTATIONS as KINDS_SERVING } from "./kinds/serving/mutations.ts";
import { MUTATIONS as LISTS } from "./lists/mutations.ts";
import { MUTATIONS as PAGE } from "./page/mutations.ts";
import { MUTATIONS as PEOPLE } from "./people/mutations.ts";
import { MUTATIONS as STORE } from "./store/mutations.ts";
import { MUTATIONS as WORKSPACES } from "./workspaces/mutations.ts";
import { MUTATIONS as WORLD } from "./world/mutations.ts";
import { MUTATIONS as WORLD_PATHS } from "./world/paths/mutations.ts";
import { MUTATIONS as WORLD_RULES } from "./world/rules/mutations.ts";
import { MUTATIONS as WORLD_VIEWS } from "./world/views/mutations.ts";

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

/** The parts of `brokenUseEvents`' hook: as Chord's `useEvents` has them, unless a mutant changes one. */
const USE_EVENTS = {
	/** What a delivered event does: calls the listener of the latest render. */
	deliver: "latest.current(event);",
	/** What the subscription depends on: the member alone. */
	deps: "member",
	/** Nothing to subscribe without a member. */
	guard: "if (member === undefined) return;",
	/** Unmounting (or a new member) ends the subscription. */
	cleanup: "return () => abort.abort();",
};

/**
 * `useEvents` as `/v1/web` would answer it were Chord's hook broken in one part (`broken`; the others as Chord's):
 * Chord's own source is linked into the copy, not copied, so the mutant is the base's re-export shadowed by an explicit
 * export, which wins over `export *`.
 */
function brokenUseEvents(broken: Partial<typeof USE_EVENTS>): string {
	const { deliver, deps, guard, cleanup } = { ...USE_EVENTS, ...broken };
	return `export * from "@nycode/chord/react";
import { useLayoutEffect as useMutantLayoutEffect, useRef as useMutantRef, useState as useMutantState } from "react";
import { withAbortSignal as mutantSignal } from "@nycode/chord/context";
export function useEvents(member: any, listener: any): void { // fixture: the generated mutant module compiles standalone, without Chord's type imports
	const latest = useMutantRef(listener);
	useMutantLayoutEffect(() => {
		latest.current = listener;
	});
	const [, rendered] = useMutantState(0);
	useEffect(() => {
		${guard}
		const abort = new AbortController();
		member.on((event: unknown) => { ${deliver} }, mutantSignal(abort.signal, BACKGROUND_CONTEXT)).catch(() => {});
		${cleanup}
	}, [${deps}]);
}`;
}

/** The entries whose targets live outside the things plugin's domain directories (its root files and other plugins'). */
const LOCAL: readonly Mutation[] = [
	{
		rule: "ERNDL-1273 r1: Remove's rule is the store's (one predicate)",
		file: `${T}/contract.ts`,
		find: 'return source.kind !== "provider" && source.kind !== "thing";',
		replace: 'return source.kind !== "provider";',
		tests: [`${T}/test/people/people.test.ts`],
	},
	{
		rule: "useAction stays pending while any of overlapping calls is out",
		file: `${T}/contract.web.ts`,
		find: ".finally(() => setRunning((count) => count - 1));",
		replace: ".finally(() => setRunning(0));",
		tests: [`${T}/test/contract.web.test.ts`],
	},
	{
		rule: "ERNDL-1271 moved-in: useAction is pending while its call runs",
		file: `${T}/contract.web.ts`,
		find: "setRunning((count) => count + 1);",
		replace: "",
		tests: [HOOKS.action],
		fails: 'data-pending=\\"true\\"',
	},
	{
		rule: "ERNDL-1271 moved-in: useAction's error is the refusal's message as text",
		file: `${T}/contract.web.ts`,
		find: ".catch((failure: unknown) => setError(errorText(failure)))",
		replace: '.catch(() => setError("failed"))',
		tests: [HOOKS.action],
		fails: 'data-error=\\"Too loud to ring\\"',
	},
	{
		rule: "ERNDL-1271 moved-in: useAction stays pending until the last of two calls ends (in a browser)",
		file: `${T}/contract.web.ts`,
		find: ".finally(() => setRunning((count) => count - 1));",
		replace: ".finally(() => setRunning(0));",
		tests: [HOOKS.action],
		fails: "Ring is still out",
	},
	{
		rule: "ERNDL-1271 moved-in: useAction's next call clears the last error",
		file: `${T}/contract.web.ts`,
		find: "setError(undefined);",
		replace: "",
		tests: [HOOKS.action],
		fails: 'data-pending=\\"true\\"][data-error=\\"\\"]',
	},
	{
		rule: "ERNDL-1271 moved-in: useAction answers one run per language (a row's callbacks stay)",
		file: `${T}/contract.web.ts`,
		find: "\t\t[errorText],",
		replace: "\t\t[errorText, running],",
		tests: [HOOKS.rows],
		fails: "only the new row renders",
	},
	{
		rule: "abortWhen leaves the controller be when its context ends first",
		file: `${T}/contract.server.ts`,
		find: "if (context.abortSignal?.aborted !== true) end();",
		replace: "end();",
		tests: [`${T}/test/contract.server.test.ts`],
	},
	{
		rule: "a cleanup takes only an automated source (by its type)",
		file: `${T}/contract.server.ts`,
		find: "deleteEverythingFrom: method(obj({ source: CleanupSource })),",
		replace: "deleteEverythingFrom: method(obj({ source: Source })),",
		tests: [`${T}/test/store/writes/cleanup.test.ts`],
		types: true,
	},
	{
		rule: "ERNDL-1346: the new held thing of an implementing kind keeps its merged contract (types)",
		file: `${T}/contract.worker.ts`,
		find: ") => Promise<AgentMade<ThingKind<C, I, F>>>;",
		replace: ") => Promise<AgentMade<AnyKind>>;",
		tests: [`${T}/test/kinds/make/held-make.test.ts`],
		types: true,
	},
	{
		rule: "ERNDL-1409 home: the install's default app is held for the page's life",
		file: `${T}/web.tsx`,
		find: "pageHold(self, DefaultAppHold);",
		replace: "void DefaultAppHold;",
		tests: ["plugins/chrome/test/frame/frame.test.ts"],
	},
	{
		rule: "target §24: at most 1,000 authors named",
		file: "plugins/notes/server.ts",
		find: "const AUTHORS = 1_000;",
		replace: "const AUTHORS = 2_000;",
		tests: ["plugins/notes/test/server.test.ts"],
	},
	{
		rule: "target §24: a cursor of another order is refused",
		file: "plugins/notes/server.ts",
		find: "if (after !== undefined && !after.startsWith(prefix)) {",
		replace: 'if (after !== undefined && after.startsWith("sideways")) {',
		tests: ["plugins/notes/test/server.test.ts", "plugins/notes/test/worker.test.ts"],
	},
	{
		rule: "notes: a tool offered only with its tick",
		file: "plugins/notes/worker.ts",
		find: "...(readable.length > 0 ? [notesRead(readable)] : []),",
		replace: "notesRead(things),",
		tests: ["plugins/notes/test/worker.test.ts"],
	},
	{
		rule: "withTicks answers a reference only when every tick named is granted",
		file: "src/api/v1/with-ticks.ts",
		find: "ticks.every((tick) => granted.has(tick))",
		replace: "ticks.some((tick) => granted.has(tick))",
		tests: ["test/api/with-ticks.test.ts"],
	},
	{
		rule: "a tick chosen at runtime guarantees only what every tick it may be gives",
		file: "src/api/v1/with-ticks.ts",
		find: "? Positions<C, Rest, Found | Common<C, First>>",
		replace: "? Positions<C, Rest, Found | MembersGivenBy<C, First>>",
		tests: ["test/api/with-ticks.test.ts"],
		types: true,
	},
	{
		rule: "a union of tick tuples guarantees only what every one of them guarantees",
		file: "src/api/v1/with-ticks.ts",
		find: "MissingFor<C, Ticks, Positions<C, Ticks>>",
		replace: "never",
		tests: ["test/api/with-ticks.test.ts"],
		types: true,
	},
	{
		rule: "a long chain of ticks giving ticks stays within the type checker's recursion limit (tail recursion)",
		file: "src/api/v1/with-ticks.ts",
		find: `	? Found
	: MembersGivenBy<
			C,
			Exclude<Extract<GivenBy<C, T>, TickName<C>>, Seen | T>,
			Seen | T,
			Found | Exclude<GivenBy<C, T>, TickName<C>>
		>;`,
		replace: `	? Found
	:
			| Exclude<GivenBy<C, T>, TickName<C>>
			| MembersGivenBy<C, Exclude<Extract<GivenBy<C, T>, TickName<C>>, Seen | T>, Seen | T>;`,
		tests: ["test/api/with-ticks.test.ts"],
		types: true,
	},
	{
		rule: "a variable-length part of withTicks' arguments guarantees nothing",
		file: "src/api/v1/with-ticks.ts",
		find: `	? Positions<C, Rest, Found | Common<C, First>>
	: Ticks extends readonly [...infer Before extends TickName<C>[], infer Last extends TickName<C>]
		? Positions<C, Before, Found | Common<C, Last>>
		: Found;`,
		replace: `	? Positions<C, Rest, Found | Common<C, First>>
	: Ticks extends readonly [...infer Before extends TickName<C>[], infer Last extends TickName<C>]
		? Positions<C, Before, Found | Common<C, Last>>
		: Found | Common<C, Ticks[number]>;`,
		tests: ["test/api/with-ticks.test.ts"],
		types: true,
	},
	{
		rule: "the sign-in plugin's link check closes a link it signed in whose sign-in ended",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "if (row === undefined) close();",
		replace: "",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "the sign-in plugin's link check leaves another authenticator's links alone",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "if (request.query.has(URL_TOKEN_PARAM)) close();",
		replace: "close();",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "an ended sign-in has the base close its open links",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "runtime.value.closeLinks(id);",
		replace: "",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a revoke refuses another person's sign-in",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "if ((await tx.get(table, { id }))?.person !== person) return false;",
		replace: "",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a URL token works only for its path",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "if (found === undefined || found.path !== request.path) return undefined;",
		replace: "if (found === undefined) return undefined;",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a URL token works once",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "	tokens.delete(hash);\n	return found.signIn;",
		replace: "	return found.signIn;",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "an unknown subject is refused where a provider makes no person",
		file: "plugins/sign-in/providers/flow.ts",
		find: 'if (makes === "none") return { kind: "refused" as const, reason: "unknown" as const };',
		replace: "",
		tests: ["plugins/sign-in/test/providers/flow.test.ts"],
	},
	{
		rule: "a sign-in issued while a removal took its person is revoked",
		file: "plugins/sign-in/providers/flow.ts",
		find: "await signIns.revoke({ person: person.id, id: issued.id }, ctx);",
		replace: "",
		tests: ["plugins/sign-in/test/providers/flow.test.ts"],
	},
	{
		rule: "an owner link is used up at its first use",
		file: "plugins/sign-in/providers/owner.ts",
		find: "		this.#hash = undefined;\n		return Date.now() < this.#expires;",
		replace: "		return Date.now() < this.#expires;",
		tests: ["plugins/sign-in/test/providers/owner.test.ts"],
	},
	{
		rule: "a revoke closes every open link of the sign-in (the base's link table)",
		file: "src/links/links.ts",
		find: "for (const close of [...(this.#closes.get(signIn) ?? [])]) close();",
		replace: "",
		tests: ["test/links/links.test.ts"],
	},
	{
		rule: "the link check judges a link by the token it carries, whichever attempt authenticated it",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "byUrlToken.get(request) : idOf(requestToken(request));",
		replace: "byUrlToken.get(request) : undefined;",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a page forgets a refused token only while it is still the one kept",
		file: "src/web/page.tsx",
		find: "if (refused !== undefined && localStorage.getItem(SIGN_IN_STORAGE) === refused) {",
		replace: "if (refused !== undefined) {",
		tests: ["test/web/page-storage.test.ts"],
	},
	{
		rule: "a sign-in unused for 400 days ends once due: at the start, and while the server runs",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "if (due >= now) {",
		replace: "if (due >= now - SIGN_IN_IDLE_MS) {",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a sign-in unused for 400 days ends while the server runs, its links closed",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "closeLinks(ended);",
		replace: "",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "the idle routine follows the table: a sign-in issued into an empty table is waited for",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "const [first] = await until(earliest, (rows) => rows.length > 0, ctx);",
		replace: "const [first] = await until(earliest, (rows) => rows.length > 1, ctx);",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "notes' list names a note once per note object: all again only when the names change",
		file: "plugins/notes/server.ts",
		find: "if (naming.names !== found.rows) naming = { names: found.rows, map: namedBy(found.rows) };",
		replace: "naming = { names: found.rows, map: namedBy(found.rows) };",
		tests: ["plugins/notes/test/server.test.ts"],
	},
	{
		rule: "a sign-in's check and the last use it makes due in one transaction (one write for concurrent uses)",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: 'if (use.kind === "signed-in" && use.touch) tx.update(table, { id }, { lastUsed: now });',
		replace:
			'if (use.kind === "signed-in" && use.touch) void self.tx(async (apart) => { apart.update(table, { id }, { lastUsed: now }); return null; }, context);',
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a sign-in's last use is written at most once a minute",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "touch: now - row.lastUsed > TOUCH_MS };",
		replace: "touch: true };",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "a sign-in unused for 400 days ends at its next use",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: 'if (use.kind === "idle") tx.delete(table, { id });',
		replace: "",
		tests: ["plugins/sign-in/test/sign-ins/sign-ins.test.ts"],
	},
	{
		rule: "the sign-in plugin's start reads nothing whole (the plans test)",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "			live = ctx;\n",
		replace:
			"			live = ctx;\n			await self.tx(async (tx) => { for await (const _ of tx.rows(table, query(SignInsTable))) {} return null; }, ctx);\n",
		tests: ["plugins/sign-in/test/plans.test.ts"],
	},
	{
		rule: "a request's token is one search of the key (the plans test)",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "const use = useOf(token, id, await tx.get(table, { id }), now);",
		replace:
			"const use = useOf(token, id, await (async () => { for await (const _ of tx.rows(table, query(SignInsTable))); return tx.get(table, { id }); })(), now);",
		tests: ["plugins/sign-in/test/plans.test.ts"],
	},
	{
		rule: "a request's token is one physical read (the plans test)",
		file: "plugins/sign-in/sign-ins/sign-ins.ts",
		find: "const use = useOf(token, id, await tx.get(table, { id }), now);",
		replace: "await tx.get(table, { id });\n\t\t\t\tconst use = useOf(token, id, await tx.get(table, { id }), now);",
		tests: ["plugins/sign-in/test/plans.test.ts"],
	},
	{
		rule: "ERNDL-1346 s4: withTicks narrows a thing held as an interface by its interface's ticks (types)",
		file: "src/api/v1/with-ticks.ts",
		find: '>(ref: InterfaceRef<I> | undefined, ...ticks: Ticks): Narrowed<InterfaceRef<I>, I["contract"], Ticks> | undefined;',
		replace: ">(ref: InterfaceRef<I> | undefined, ...ticks: Ticks): InterfaceRef<I> | undefined;",
		tests: [`${T}/test/kinds/interface/thing-as.test.ts`],
		types: true,
	},
	{
		rule: "ERNDL-1271 moved-in: the session's hold is released with the last component naming it",
		file: "src/api/v1/page/held.ts",
		find: "entry.users -= 1;",
		replace: "entry.users -= 0;",
		tests: [HOOKS.names],
		fails: "window.longTimers.length >",
	},
	{
		rule: "ERNDL-1271 moved-in: the page's linger is 30 s",
		file: "src/api/v1/page/held.ts",
		find: "export const HELD_LINGER_MS = 30_000;",
		replace: "export const HELD_LINGER_MS = 29_000;",
		tests: [HOOKS.names],
		fails: "the last unmount arms one 30 s release",
	},
	{
		rule: "ERNDL-1271 moved-in: the linger starts when the last user leaves",
		file: "src/api/v1/page/held.ts",
		find: "if (entry.users > 0) return;",
		replace: "if (entry.timer !== undefined) return;",
		tests: [HOOKS.names],
		fails: "a partial unmount arms no release",
	},
	{
		rule: "ERNDL-1271 moved-in: useEvents calls the latest listener",
		file: "src/api/v1/web.ts",
		find: 'export * from "@nycode/chord/react";',
		replace: brokenUseEvents({ deliver: "listener(event);" }),
		tests: [HOOKS.events],
		fails: "the latest listener heard it",
	},
	{
		rule: "ERNDL-1271 moved-in: useEvents subscribes once per member, not per listener",
		file: "src/api/v1/web.ts",
		find: 'export * from "@nycode/chord/react";',
		replace: brokenUseEvents({ deps: "member, listener" }),
		tests: [HOOKS.events],
		fails: "one subscription each, across renders",
	},
	{
		rule: "ERNDL-1271 moved-in: an event re-renders nothing by itself",
		file: "src/api/v1/web.ts",
		find: 'export * from "@nycode/chord/react";',
		replace: brokenUseEvents({ deliver: "latest.current(event); rendered((n: number) => n + 1);" }),
		tests: [HOOKS.events],
		fails: "the event rendered nothing",
	},
	{
		rule: "ERNDL-1271 moved-in: useEvents does nothing for an undefined member",
		file: "src/api/v1/web.ts",
		find: 'export * from "@nycode/chord/react";',
		replace: brokenUseEvents({ guard: "" }),
		tests: [HOOKS.events],
		fails: "reading 'on'",
	},
	{
		rule: "ERNDL-1271 moved-in: unmounting stops useEvents",
		file: "src/api/v1/web.ts",
		find: 'export * from "@nycode/chord/react";',
		replace: brokenUseEvents({ cleanup: "" }),
		tests: [HOOKS.events],
		fails: "the unmounted listener heard nothing",
	},
	{
		rule: "ERNDL-1271 moved-in: the page and its scripts load signed out",
		file: "src/server.ts",
		find: "// Page code and plugin names are no secret; every piece of data flows over the authenticated link only.\n\t\t\t\tpublic: true,",
		replace: "public: false,",
		tests: [HOOKS.signedOut],
		fails: '.p4-signed-out") !== null',
	},
	{
		rule: "ERNDL-1271 moved-in: a page without a token deletes nothing from storage",
		file: "src/web/page.tsx",
		find: "\t\tsessionStorage.removeItem(PAGE_SIGN_IN_STORAGE);\n\t\tsignOut();",
		replace: "\t\tsessionStorage.removeItem(PAGE_SIGN_IN_STORAGE);\n\t\tlocalStorage.clear();\n\t\tsignOut();",
		tests: [HOOKS.signedOut],
		fails: "storage left as it was",
	},
	{
		rule: "ERNDL-1271 moved-in: a refused token signs the page out",
		file: "src/web/page.tsx",
		find: "if (response?.status !== 401) return true;",
		replace: "return true;",
		tests: [HOOKS.signedOut],
		fails: "no reconnect once refused",
	},
	{
		rule: "ERNDL-1271 moved-in: a page refused stops reconnecting",
		file: "src/web/page.tsx",
		find: "signOut(token);\n\treturn false;",
		replace: "signOut(token);\n\treturn true;",
		tests: [HOOKS.signedOut],
		fails: "no reconnect once refused",
	},
	{
		rule: "ERNDL-1271 moved-in: the page draws in its one React root",
		file: "src/web/page.tsx",
		find: "\troot.render(<SignedOut />);",
		replace: '\tcreateRoot(document.getElementById("root")!).render(<SignedOut />);',
		tests: [HOOKS.signedOut],
		fails: "one root: the page, then its signed-out view",
	},
	{
		rule: "ERNDL-1271 moved-in: a refused token still kept is forgotten (in a browser)",
		file: "src/web/page.tsx",
		find: "\t\tlocalStorage.removeItem(SIGN_IN_STORAGE);",
		replace: "",
		tests: [HOOKS.signedOut],
		fails: "the refused token forgotten",
	},
	{
		rule: "ERNDL-1271 moved-in: a refused token is forgotten only while it is still the one kept (in a browser)",
		file: "src/web/page.tsx",
		find: "if (refused !== undefined && localStorage.getItem(SIGN_IN_STORAGE) === refused) {",
		replace: "if (refused !== undefined) {",
		tests: [HOOKS.signedOut],
		fails: "the other tab's token stays",
	},
	{
		rule: "ERNDL-1271 moved-in: a note's row renders only when its note or the writer changes (memo)",
		file: "plugins/notes/page/notes-view.tsx",
		find: "const NoteRow = memo(function NoteRow({",
		replace: "const NoteRow = (function NoteRow({",
		tests: [HOOKS.rows],
		fails: "only the new row renders",
	},
	{
		rule: "ERNDL-1271 moved-in: a row's edit callback stays while the writer and run stay",
		file: "plugins/notes/page/notes-view.tsx",
		find: "\t\t[write, run],\n\t);",
		replace: "\t\t[write, run, list],\n\t);",
		tests: [HOOKS.rows],
		fails: "only the new row renders",
	},
];

await mutate([
	...ACCESS,
	...KINDS,
	...KINDS_INTERFACE,
	...KINDS_MAKE,
	...KINDS_SERVING,
	...LISTS,
	...PAGE,
	...PEOPLE,
	...STORE,
	...WORKSPACES,
	...WORLD,
	...WORLD_PATHS,
	...WORLD_RULES,
	...WORLD_VIEWS,
	...LOCAL,
]);
