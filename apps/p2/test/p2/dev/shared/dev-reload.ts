// The helpers of the dev server's reload tests (dev-reload.test.ts, dev-forced-restart.test.ts): the reload CLI,
// a copied project's probe plugin sources, and the probe contracts both facets serve.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { num, str } from "@nycode/schema";
import { BACKGROUND_CONTEXT, method, param, remote, serverHost, sessionHost } from "@p2/app/v1";
import { type Followed, http, type LocalOwner, localOwner, until } from "../../helpers.ts";
import { jsLiteral } from "../js-literal.ts";

/** `npm run reload -- <args>` in `project` against the supervisor of `dataDir`: its exit code and output. */
export function reloadCli(
	project: string,
	dataDir: string,
	args: string[] = [],
): Promise<{ code: number; output: string }> {
	return new Promise((resolve, reject) => {
		const command = spawn("npm", ["run", "reload", "--", ...args], {
			cwd: project,
			env: { ...process.env, P2_DATA_DIR: dataDir },
			stdio: ["ignore", "pipe", "pipe"],
		});
		let output = "";
		command.stdout.on("data", (chunk: Buffer) => {
			output += chunk.toString();
		});
		command.stderr.on("data", (chunk: Buffer) => {
			output += chunk.toString();
		});
		command.on("error", reject);
		command.on("close", (code) => resolve({ code: code ?? 1, output }));
	});
}

/** `text` with its one `from` replaced by `to`: a patch of a copied source file whose target moved fails the case. */
export function patched(text: string, from: string, to: string): string {
	assert.equal(text.split(from).length, 2, `the patched file has one ${JSON.stringify(from)}`);
	return text.replace(from, to);
}

/** Local owner sessions of a dev server by port (each restart listens on a new one), signed in on first use. */
export function localOwners(dataDir: string): (port: number) => Promise<LocalOwner> {
	const owners = new Map<number, Promise<LocalOwner>>();
	return (port) => {
		const known = owners.get(port);
		if (known) return known;
		const owner = localOwner({ port, dataDir });
		owners.set(port, owner);
		return owner;
	};
}

/** A test plugin's probe on session workers (`name`) and its twin on the server (`name-server`): one type, one place. */
export function probes(name: string) {
	const methods = { label: method(undefined, str()), pid: method(undefined, num()) };
	return {
		worker: remote(name, {
			version: 1,
			params: { session: param.str() },
			hostAddress: sessionHost,
			methods,
		}),
		server: remote(`${name}-server`, {
			version: 1,
			params: {},
			hostAddress: serverHost,
			methods,
		}),
	};
}
export const { worker: Probe, server: ServerProbe } = probes("test.dev-probe");
export const contractSource = `import { num, obj, str } from "@nycode/schema";
import { method, param, remote, serverHost, sessionHost } from "@p2/app/v1";
const methods = { label: method(undefined, str()), pid: method(undefined, num()) };
export const Probe = remote("test.dev-probe", { version: 1, params: { session: param.str() },
hostAddress: sessionHost, methods });
export const ServerProbe = remote("test.dev-probe-server", { version: 1, params: {}, hostAddress: serverHost, methods });`;
/** A probe facet of `kind` (`server` or `worker`): its probe answers the label and the process id. */
export function facetSource(kind: "server" | "worker"): string {
	return `import { defineFacet } from "@p2/app/v1";
import { Probe, ServerProbe } from "./contract.ts";
import { label } from "./nested/label.ts";
const probe = () => ({ label: async () => label, pid: async () => process.pid });
export default defineFacet((host) => host.serve(${kind === "server" ? "ServerProbe" : "Probe"}, probe));`;
}

/**
 * Asserts that `path` has no route (its plugin's was removed): it answers as a path nobody registered, which a request
 * without credentials gets as the sign-in page (401), never revealing which paths exist.
 */
export async function unregistered(port: number, path: string): Promise<void> {
	const gone = await http(port, path);
	const never = await http(port, "/__dev_never_registered");
	assert.deepEqual([gone.status, never.status], [401, 401], `${path}: registration was removed`);
	for (const answer of [gone, never]) assert.match(answer.body, /<title>Nycode · Sign in<\/title>/);
}

/** A probe facet of `kind` whose eager object serves a route (server) and records its close in `directory`. */
export function lifecycleFacet(directory: string, name: string, route: string, kind: "server" | "worker"): string {
	return `import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineFacet, local } from "@p2/app/v1";
import { Routes } from "@p2/app/v1/server";
import { Probe, ServerProbe } from "./contract.ts";
import { label } from "./nested/label.ts";
const Eager = local(${jsLiteral(`test.${name}.lifecycle`)}, { version: 1, params: {}, members: {} });
export default defineFacet((host) => {
 const probe = () => ({ label: async () => label, pid: async () => process.pid });
 host.serve(${kind === "server" ? "ServerProbe" : "Probe"}, probe);
 host.serve(Eager, (_params, self) => {
  ${kind === "server" ? `self.contribute(Routes, { ${JSON.stringify(`GET ${route}`)}: (_request, response) => response.end(${jsLiteral(name)}) });` : ""}
  self.open(async () => null, () => writeFileSync(join(${JSON.stringify(directory)}, ${JSON.stringify(`${name}-disposed-`)} + process.pid), "closed"));
  return {};
 });
});`;
}

/** A plugin directory's package.json (Chord's plugins are packages). */
export const pluginPackage = (directory: string) =>
	writeFile(
		join(directory, "package.json"),
		JSON.stringify({ name: directory.split("/").at(-1), private: true, type: "module" }),
	);

const emptyFacet = 'import { defineFacet } from "@p2/app/v1"; export default defineFacet(() => {});';
export const webFacet = `import "./style.css"; ${emptyFacet}`;

/**
 * Stops an `endless …` run of `chat` once its stream passed `sentinel` (the fake model's echo begins with the prompt,
 * which the switched chat code may extend), so the entry the stop keeps names it.
 */
export async function stopStreamed(
	chat: { readonly view: Followed<unknown>; stop(context: typeof BACKGROUND_CONTEXT): Promise<unknown> },
	sentinel: string,
) {
	const streamed = new RegExp(`${sentinel}[^"]* streaming`);
	await until(chat.view, (value) => streamed.test(JSON.stringify(value)));
	await chat.stop(BACKGROUND_CONTEXT);
}

// The hang guard of this file's cases, far above their time: each starts dev servers and their workers again and
// again (35 s alone, 95 s at a load of 55; the suite's 120 s was hit at load 43 with nothing wrong, ERNDL-1412).
export const DEV_CASE = { timeout: 600_000 };
