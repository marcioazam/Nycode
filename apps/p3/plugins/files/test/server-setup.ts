// The shared setup of the files plugin's server tests (`testPlugin`, beside the things and environments plugins'
// server facets): the plugin loaded before each case with a real temporary folder (`root`) holding `src/main.ts`
// and `README.md`, everyone in Nycode given Browse on the one Files; `person`, `grant` and `holding` for a caller's
// hold, `route`, `request`, `download` and `upload` for the routes as the HTTP component calls them, and `deadline`
// for a wait that must end. Importing this module registers the hooks; the values are the current case's.

import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type P3Principal, type Reference } from "@nycode/p3/v1";
import { Http, type HttpRequest, type HttpResponse } from "@nycode/p3/v1/server";
import { type TestedPlugin, testPlugin } from "@nycode/p3/v1/testing";
import { MACHINE_KIND } from "../../environments/contract.ts";
import environmentsServer from "../../environments/server.ts";
import { seeded } from "../../environments/test/seeded.ts";
import { OneThing, ThingsStore } from "../../things/contract.server.ts";
import type { Party, Source } from "../../things/contract.ts";
import thingsServer from "../../things/server.ts";
import { DOWNLOAD_PATH, Files, FilesKind, UPLOAD_PATH } from "../kind.ts";

/** A person's principal. */
export type Person = Extract<P3Principal, { kind: "person" }>;

/** Who sets things up in the tests. */
export const BY: Source = { kind: "plugin", plugin: "test" };

/** What the files plugin's server facet uses of other plugins. */
const STUBS = [
	{ name: "@earendil-works/p3-things", facet: thingsServer },
	{ name: "@earendil-works/p3-environments", facet: environmentsServer },
];

export let t: TestedPlugin<P3Principal>;
export let things: Reference<typeof ThingsStore>;
export let nycode: string;
export let files: string;
export let machine: string;
export let root: string;

beforeEach(async () => {
	t = await testPlugin(fileURLToPath(new URL("../", import.meta.url)), { kind: "server", stubs: STUBS }, context);
	things = await t.host.get(ThingsStore, {}, context);
	nycode = (await things.workspaces.children.page({ parent: "" }, 1, context)).items[0]!.workspace;
	files = await seeded(await t.host.get(OneThing, { kind: FilesKind.name }, context), context);
	machine = await seeded(await t.host.get(OneThing, { kind: MACHINE_KIND }, context), context);
	// Who may lets everyone in Nycode browse, as the owner would: the kind gives nobody anything ("the defaults").
	await grant(nycode, files, { kind: "everyone" }, ["browse"]);
	// A real path, as Files answers paths (on macOS the temporary folder is behind a link).
	root = await realpath(await mkdtemp(join(tmpdir(), "p3-files-test-")));
	await mkdir(join(root, "src"));
	await writeFile(join(root, "src", "main.ts"), "console.log(1);\n");
	await writeFile(join(root, "README.md"), "# hello\n");
});

afterEach(async () => {
	await t.close(context);
	await rm(root, { recursive: true, force: true });
});

/** Makes person `name`, put into `workspace`; their principal. */
export async function person(name: string, workspace = nycode): Promise<Person> {
	const id = await things.createPerson({ name, madeBy: BY }, context);
	await things.putParty({ workspace, party: { kind: "person", person: id }, source: BY }, context);
	return { kind: "person", id, name };
}

/** Gives (or withholds, `gives: false`) `party` the ticks `ticks` on `thing` in `where`. */
export const grant = (where: string, thing: string, party: Party, ticks: string[], gives = true) =>
	things.setGrants(
		{ source: BY, grants: ticks.map((tick) => ({ workspace: where, thing, party, tick, gives })) },
		context,
	);

/** Runs `fn` with `principal`'s Files held in `where`. */
export function holding<T>(
	principal: P3Principal,
	where: string,
	fn: (files: Reference<typeof Files>, ctx: Ctx<P3Principal>) => Promise<T>,
): Promise<T> {
	return t.root(
		async (ctx) => fn(await ctx.get(Files, { workspace: where, thing: files }, { readyTimeout: 500 }), ctx),
		context,
		{ principal },
	);
}

/** The route `key` (`GET /files/download`, `PUT /files/upload`) as the HTTP component calls it. */
export function route(key: string) {
	const entry = t
		.contributions(Http)
		.flatMap(({ value }) => Object.entries(value.routes ?? {}))
		.find(([name]) => name === key)![1];
	return typeof entry === "function" ? entry : entry.handler;
}

/** A request to `url` (an address a member answered) with `body`'s pieces as its body. */
export function request(url: string, method: "GET" | "PUT", body: readonly Uint8Array[] = []): HttpRequest {
	const query = new URL(url, "http://p3").searchParams;
	return {
		method,
		query,
		body: async function* () {
			for (const piece of body) yield piece;
		},
	} as unknown as HttpRequest;
}

/** Downloads what `url` names as `ctx`'s caller: the route's answer and, for bytes, all of them. */
export async function download(
	url: string,
	ctx: Ctx<P3Principal>,
): Promise<{ response: HttpResponse; bytes?: Buffer }> {
	const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
	if (response.kind !== "bytes") return { response };
	return { response, bytes: Buffer.from(await response.read(0, response.size!, ctx)) };
}

/** Uploads `body` to `path` as the caller of `f`: the route's answer. */
export async function upload(
	f: Reference<typeof Files>,
	path: string,
	body: readonly Uint8Array[],
	ctx: Ctx<P3Principal>,
) {
	const { url } = await f.upload!({ machine, path }, ctx);
	return route(`PUT ${UPLOAD_PATH}`)(request(url, "PUT", body), ctx);
}

/** `promise`, failed after 5 s instead of hanging (a test that would wait forever fails). */
export function deadline<T>(promise: Promise<T>, ms = 5000): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_resolve, reject) => {
		timer = setTimeout(() => reject(new Error(`still waiting after ${ms} ms`)), ms);
	});
	return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}
