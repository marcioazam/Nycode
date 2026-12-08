// The files plugin's server facet, its ticks and what a call may reach (`testPlugin`, beside the things and
// environments plugins' server facets): Files is made in Nycode once and gives everyone there Browse; Browse lists,
// searches and opens, Edit uploads, renames and removes, and with no tick there is no member; both ticks are for
// people only. Every call reaches its machine as the caller: a machine hidden in the workspace or with `@open`
// withheld is refused, so are relative paths, Nycode's data folder and what holds it. Removing or moving a link acts
// on the link. A Files hidden below is not there. A held Files loses Browse in the flush in which it is withheld.

import assert from "node:assert/strict";
import { lstat, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, defineFacet, until } from "@nycode/p3/v1";
import { ServerRuntime } from "@nycode/p3/v1/server";
import { collected, within } from "../../../test/until.ts";
import { MACHINE_KIND } from "../../environments/contract.ts";
import environmentsServer from "../../environments/server.ts";
import { seeded } from "../../environments/test/seeded.ts";
import { Gives, OneThing } from "../../things/contract.server.ts";
import { OPEN } from "../../things/contract.ts";
import { kindServer, refused } from "../../things/test/kind-server.ts";
import { FILES_BROWSES, FILES_EDITS, Files, FilesKind } from "../kind.ts";
import filesServer from "../server.ts";
import {
	BY,
	download,
	files,
	grant,
	holding,
	machine,
	nycode,
	type Person,
	person,
	root,
	t,
	things,
	upload,
} from "./server-setup.ts";

describe("Files and its ticks", () => {
	it("is made in Nycode once; Browse, as Who may gives it, gives what it names; people only", async () => {
		const ann = await person("Ann");
		assert.deepEqual(await holding(ann, nycode, async (f) => [...f.granted].sort()), [
			"browse",
			"entries",
			"open",
			"search",
		]);
		assert.equal(
			await seeded(await t.host.get(OneThing, { kind: FilesKind.name }, context), context),
			files,
			"the same thing on a second hold",
		);
		await refused(grant(nycode, files, { kind: "agents" }, ["browse"]), "invalid");
		await things.putParty({ workspace: nycode, party: { kind: "agent", session: "s1" }, source: BY }, context);
		await refused(
			holding({ kind: "worker", session: "s1" }, nycode, async () => null),
			"forbidden",
		);
	});

	it("Browse lists, searches and opens; without Edit nothing changes; with no tick no member", async () => {
		const ann = await person("Ann");
		await holding(ann, nycode, async (f, ctx) => {
			const listed = await f.entries!({ machine, path: root }, ctx);
			assert.deepEqual(
				listed.entries.map(({ name, kind }) => [name, kind]),
				[
					["src", "directory"],
					["README.md", "file"],
				],
			);
			assert.equal(listed.next, undefined);
			const found = await f.search!({ machine, path: root, query: "MAIN" }, ctx);
			assert.deepEqual(found, { hits: [{ path: join(root, "src", "main.ts"), kind: "file" }], truncated: false });
			const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
			assert.equal(new URL(url, "http://p3").searchParams.get("path"), join(root, "README.md"));
			assert.equal((await download(url, ctx)).bytes?.toString(), "# hello\n");
			assert.equal(f.upload, undefined);
			assert.equal(f.rename, undefined);
			assert.equal(f.remove, undefined);
		});
		await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
		assert.deepEqual(await holding(ann, nycode, async (f) => [...f.granted]), []);
	});

	it("Edit uploads in one request, renames and removes", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const target = join(root, "upload.bin");
		const bytes = Buffer.alloc(300 * 1024, 7);
		await holding(ann, nycode, async (f, ctx) => {
			const answer = await upload(f, target, [bytes.subarray(0, 1000), bytes.subarray(1000)], ctx);
			assert.equal(answer.kind, "json");
			assert.deepEqual(await readFile(target), bytes);
			await f.rename!({ machine, from: target, to: join(root, "src", "moved.bin") }, ctx);
			await f.remove!({ machine, path: join(root, "src") }, ctx);
			const names = (await f.entries!({ machine, path: root }, ctx)).entries.map(({ name }) => name);
			assert.deepEqual(names, ["README.md"]);
		});
	});
});

describe("the owner, guests and the one thing (slice 1's rules)", () => {
	it("gives the owner Browse and Edit without being put in, also where Browse is withheld from everyone", async () => {
		const id = await things.createPerson({ name: "Olga", madeBy: BY }, context);
		await things.setOwner({ person: id, owner: true }, context);
		await grant(nycode, files, { kind: "everyone" }, ["browse"], false);
		const olga: Person = { kind: "person", id, name: "Olga" };
		assert.deepEqual(await holding(olga, nycode, async (f) => [...f.granted].sort()), [
			...[...FILES_BROWSES, ...FILES_EDITS, "browse", "edit"].sort(),
		]);
	});

	// Round 5 (Opus M2): a machine's files are all of it, its secrets too, until folder limits exist (ERNDL-1151).
	it("gives nobody anything by default: not a person in Nycode, not a guest, not an agent", async () => {
		assert.deepEqual(FilesKind.info.defaultGrants, {});
		// What Who may gave in this file's setup, reset: the kind's defaults alone.
		await things.setTick(
			{ workspace: nycode, thing: files, party: { kind: "everyone" }, tick: "browse", source: BY },
			context,
		);
		await refused(
			holding(await person("Ann"), nycode, async () => null),
			"forbidden",
		);
		const link = await things.createInvite({ workspace: nycode, name: "Grandma", as: "guest", by: BY }, context);
		const grandma = (await things.redeemInvite({ secret: link }, context))!;
		const guest: Person = { kind: "person", id: grandma.person, name: grandma.name };
		await refused(
			holding(guest, nycode, async () => null),
			"forbidden",
		);
		await things.putParty({ workspace: nycode, party: { kind: "agent", session: "s1" }, source: BY }, context);
		await refused(
			holding({ kind: "worker", session: "s1" }, nycode, async () => null),
			"forbidden",
		);
	});

	it("is made again with a new id when its last link goes, and the new one is the one in Nycode", async () => {
		await things.unlink({ workspace: nycode, thing: files }, context);
		const again = await t.host.get(OneThing, { kind: FilesKind.name }, context);
		const next = await until(again.thing, (id) => id !== "" && id !== files, within("the new Files", context));
		const ann = await person("Ann");
		await grant(nycode, next, { kind: "person", person: ann.id }, ["browse"]);
		const granted = await t.root(
			async (ctx) =>
				[...(await ctx.get(Files, { workspace: nycode, thing: next }, { readyTimeout: 500 })).granted].sort(),
			context,
			{ principal: ann },
		);
		assert.deepEqual(granted, [...FILES_BROWSES, "browse"].sort());
	});
});

describe("where a call may reach", () => {
	it("refuses a machine hidden in the workspace, with its message", async () => {
		const child = await things.createWorkspace(
			{ kind: "things.workspace", name: "Family", parent: nycode, by: BY },
			context,
		);
		const leo = await person("Leo", child);
		await holding(leo, child, async (f, ctx) => {
			await f.entries!({ machine, path: root }, ctx);
			await things.setSwitch({ workspace: child, item: { kind: "thing", thing: machine }, shown: false }, context);
			await until(f.state, (state) => state.kind === "live", within("the hold", ctx));
			await refused(f.entries!({ machine, path: root }, ctx), "forbidden", "notHere");
			await refused(f.entries!({ machine: "elsewhere", path: root }, ctx), "forbidden", "notHere");
		});
	});

	it("refuses the machine to a person `@open` is withheld from, and Files stays theirs (1172 test 1)", async () => {
		const leo = await person("Leo");
		await grant(nycode, machine, { kind: "person", person: leo.id }, [OPEN], false);
		await holding(leo, nycode, async (f, ctx) => {
			assert.deepEqual([...f.granted].sort(), ["browse", "entries", "open", "search"]);
			await refused(f.entries!({ machine, path: root }, ctx), "forbidden", "notHere");
			await refused(f.open!({ machine, path: join(root, "README.md") }, ctx), "forbidden", "notHere");
		});
	});

	it("refuses relative paths, Nycode's data folder, a link into it, and removing what holds it", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const dataDir = (await t.host.registry(ServerRuntime, context)).value.dataDir;
		await symlink(dataDir, join(root, "data"));
		await holding(ann, nycode, async (f, ctx) => {
			await refused(f.entries!({ machine, path: "src" }, ctx), "invalid", "notAbsolute");
			await refused(f.entries!({ machine, path: dataDir }, ctx), "invalid", "hidden");
			await refused(f.entries!({ machine, path: join(root, "data") }, ctx), "invalid", "hidden");
			await refused(f.remove!({ machine, path: dirname(dataDir) }, ctx), "invalid", "hidden");
			await refused(f.remove!({ machine, path: "/" }, ctx), "invalid", "root");
			await refused(f.upload!({ machine, path: join(root, "data", "x") }, ctx), "invalid", "hidden");
			await refused(f.entries!({ machine, path: join(root, "nothing") }, ctx), "invalid", "notFound");
			const listed = await f.entries!({ machine, path: dirname(dataDir) }, ctx);
			assert.equal(
				listed.entries.some(({ path }) => path === dataDir),
				false,
			);
		});
	});

	it("is not there in a workspace below that hides it", async () => {
		const child = await things.createWorkspace(
			{ kind: "things.workspace", name: "Family", parent: nycode, by: BY },
			context,
		);
		const leo = await person("Leo", child);
		await things.setSwitch({ workspace: child, item: { kind: "thing", thing: files }, shown: false }, context);
		await refused(
			holding(leo, child, async () => null),
			"forbidden",
		);
	});
});

describe("links: removing or moving one acts on the link", () => {
	it("removes a link, not the folder it points to; a dangling link too (opus repro)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await symlink(join(root, "src"), join(root, "shortcut"));
		await symlink(join(root, "gone"), join(root, "dangling"));
		await holding(ann, nycode, async (f, ctx) => {
			await f.remove!({ machine, path: join(root, "shortcut") }, ctx);
			await f.remove!({ machine, path: join(root, "dangling") }, ctx);
		});
		assert.equal(await readFile(join(root, "src", "main.ts"), "utf8"), "console.log(1);\n");
		await assert.rejects(lstat(join(root, "shortcut")), { code: "ENOENT" });
		await assert.rejects(lstat(join(root, "dangling")), { code: "ENOENT" });
	});

	it("moves a link, not what it points to", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await symlink(join(root, "src"), join(root, "shortcut"));
		await holding(ann, nycode, (f, ctx) =>
			f.rename!({ machine, from: join(root, "shortcut"), to: join(root, "moved") }, ctx),
		);
		assert.equal((await lstat(join(root, "moved"))).isSymbolicLink(), true);
		assert.equal(await readFile(join(root, "src", "main.ts"), "utf8"), "console.log(1);\n");
	});
});

describe("a held Files", () => {
	it("keeps no answers of its caller once its hold is released (guide 8.7)", async () => {
		const ann = await person("Ann");
		const answers = await holding(ann, nycode, async (f, ctx) => {
			await f.entries!({ machine, path: root }, ctx);
			const gives = await t.host.get(Gives, { workspace: nycode, caller: `person:${ann.id}` }, context);
			const held = new WeakRef(gives.answers.value);
			gives.release();
			return held;
		});
		assert.ok(await collected([answers]));
	});

	it("loses Browse in the flush in which it is withheld: the next call fails", async () => {
		const ann = await person("Ann");
		await holding(ann, nycode, async (f, ctx) => {
			const entries = f.entries!;
			await entries({ machine, path: root }, ctx);
			await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
			await until(
				f.state,
				(state) => state.kind === "live" && f.entries === undefined,
				within("Browse withheld", ctx),
			);
			await refused(entries({ machine, path: root }, ctx), "forbidden");
		});
	});
});

describe("the cost of Files", () => {
	// On the counted host (`kindServer`): the machine's info and the caller's answer on it are shared, a listing reads
	// the machine, not the store.
	it("is no query run per holder after the first, and none for a listing", async () => {
		const dir = await mkdtemp(join(tmpdir(), "p3-files-cost-"));
		const runtime = { dataDir: dir, workRoot: join(dir, "work"), machine: { user: "test", hostname: "test" } };
		const beside = [
			{
				name: "p3.server",
				facet: defineFacet((h) => h.serve(ServerRuntime, { compose: () => runtime as ServerRuntime })),
			},
			{ name: "@earendil-works/p3-environments", facet: environmentsServer },
		];
		const plugin = {
			name: "@earendil-works/p3-files",
			root: fileURLToPath(new URL("../", import.meta.url)),
			server: filesServer,
		};
		const k = await kindServer(plugin, FilesKind, context, beside);
		try {
			const thing = await seeded(await k.host.get(OneThing, { kind: FilesKind.name }, context), context);
			const device = await seeded(await k.host.get(OneThing, { kind: MACHINE_KIND }, context), context);
			const persons = [await k.person("Ann"), await k.person("Ben"), await k.person("Cy")];
			await k.tick(k.nycode, thing, { kind: "everyone" }, "browse", true);
			const first = await k.holders(persons.slice(0, 1), k.nycode, thing);
			try {
				const before = k.count("chord.query.runs");
				const more = await k.holders(persons.slice(1), k.nycode, thing);
				await more.release();
				const [{ ref, ctx }] = first.held as [(typeof first.held)[number]];
				await ref.entries!({ machine: device, path: root }, ctx);
				assert.equal(k.count("chord.query.runs") - before, 0);
			} finally {
				await first.release();
			}
		} finally {
			await k.close();
			await rm(dir, { recursive: true, force: true });
		}
	});
});
