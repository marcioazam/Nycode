// The files plugin's routes as the HTTP component calls them (`testPlugin`, beside the things and environments
// plugins' server facets): a download reads one opened file to its end, following it across an atomic save; it
// refuses the next piece once Browse is withheld, a stranger at once. An upload lands whole or not at all, beside
// nothing it did not make: never a mixture of two, never over a sibling named like its partial or through a link at
// the target; staged at 0600, it keeps a replaced file's bits and gives a new file the default. A transfer's
// lifetime: its reader or staged file closes once, also when a tick or the machine is withheld in the middle, its
// write cut when Edit goes; the staged files an earlier process left are swept at the next upload, a file that took
// one's place never removed, a removal that failed remembered for the next sweep.

import assert from "node:assert/strict";
import { chmod, lstat, mkdir, readdir, readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { type Context, BACKGROUND_CONTEXT as context, type Reference, until } from "@nycode/p3/v1";
import { type BinaryReader, FileError, type HttpRequest } from "@nycode/p3/v1/server";
import { eventually, within } from "../../../test/until.ts";
import { MachineHosts, type StagedFile } from "../../environments/contract.server.ts";
import { OPEN } from "../../things/contract.ts";
import { DOWNLOAD_PATH, UPLOAD_PATH } from "../kind.ts";
import { must } from "../places.ts";
import { owned, StagingStore } from "../staging.ts";
import {
	BY,
	deadline,
	files,
	grant,
	holding,
	machine,
	nycode,
	person,
	request,
	root,
	route,
	t,
	things,
	upload,
} from "./server-setup.ts";

describe("the routes", () => {
	it("a download follows one opened file across an atomic save (astra repro)", async () => {
		const ann = await person("Ann");
		const file = join(root, "report");
		await writeFile(file, "A1A2");
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.open!({ machine, path: file }, ctx);
			const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
			assert.equal(response.kind, "bytes");
			const head = await response.read(0, 2, ctx);
			await writeFile(`${file}.new`, "B1B2");
			await rename(`${file}.new`, file);
			const tail = await response.read(2, 2, ctx);
			assert.equal(Buffer.concat([head, tail]).toString(), "A1A2");
		});
	});

	it("a download refuses the next piece once Browse is withheld, and a stranger at once", async () => {
		const ann = await person("Ann");
		const file = join(root, "report");
		await writeFile(file, "A1A2");
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.open!({ machine, path: file }, ctx);
			const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
			assert.equal(response.kind, "bytes");
			await response.read(0, 2, ctx);
			await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
			await until(f.state, () => f.open === undefined, within("Browse withheld", ctx));
			await assert.rejects(response.read(2, 2, ctx));
		});
		const stranger = await person(
			"Sam",
			await things.createWorkspace({ kind: "things.workspace", name: "Elsewhere", parent: nycode, by: BY }, context),
		);
		const url = `${DOWNLOAD_PATH}?${new URLSearchParams({ workspace: nycode, thing: files, machine, path: file })}`;
		const answer = await t.root((ctx) => route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx), context, {
			principal: stranger,
		});
		assert.deepEqual(answer, { kind: "error", status: 403 });
	});

	it("two uploads of one name never publish a mixture (astra repro)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const path = join(root, "report");
		await holding(ann, nycode, async (f, ctx) => {
			const pieces = (a: string, b: string) => [Buffer.from(a), Buffer.from(b)];
			await Promise.all([upload(f, path, pieces("A1", "A2"), ctx), upload(f, path, pieces("B1", "B2"), ctx)]);
		});
		assert.ok(["A1A2", "B1B2"].includes(await readFile(path, "utf8")));
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "report", "src"]);
	});

	it("an upload never changes another file: a sibling named like its partial, a link at the target (astra repro)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await writeFile(join(root, "draft.p3-upload"), "keep my file");
		await symlink(join(root, "README.md"), join(root, "linked"));
		await holding(ann, nycode, async (f, ctx) => {
			await upload(f, join(root, "draft"), [Buffer.from("a")], ctx);
			await upload(f, join(root, "linked"), [Buffer.from("new")], ctx);
		});
		assert.equal(await readFile(join(root, "draft.p3-upload"), "utf8"), "keep my file");
		assert.equal(await readFile(join(root, "README.md"), "utf8"), "# hello\n");
		assert.equal(await readFile(join(root, "linked"), "utf8"), "new");
	});

	it("an upload that fails or loses Edit midway leaves nothing behind (astra repro)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: join(root, "draft") }, ctx);
			const broken = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("a");
					throw new Error("the browser went away");
				},
			} as unknown as HttpRequest;
			await assert.rejects(route(`PUT ${UPLOAD_PATH}`)(broken, ctx), /went away/);
			const revoking = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("a");
					await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"], false);
					await until(f.state, () => f.upload === undefined, within("Edit withheld", ctx));
					yield Buffer.from("b");
				},
			} as unknown as HttpRequest;
			assert.deepEqual(await route(`PUT ${UPLOAD_PATH}`)(revoking, ctx), { kind: "error", status: 403 });
		});
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});
});

describe("a transfer's lifetime (round 2)", () => {
	/** The host of the test's machine, as the routes reach it (one connection, kept). */
	const hostOf = async () => (await (await t.host.registry(MachineHosts, context)).value(machine, context))!;

	/** Wraps the machine's `openBinaryReader` while `fn` runs: `wrap` gets each reader opened; the closes counted. */
	async function readers(
		wrap: (reader: BinaryReader) => BinaryReader,
		fn: (closes: () => number) => Promise<void>,
	): Promise<void> {
		const at = await hostOf();
		const original = at.env.openBinaryReader.bind(at.env);
		let closes = 0;
		at.env.openBinaryReader = async (...args) => {
			const opened = await original(...args);
			if (!opened.ok) return opened;
			const reader = wrap(opened.value);
			const close = reader.close.bind(reader);
			return {
				ok: true,
				value: Object.assign(Object.create(reader) as BinaryReader, {
					close: (ctx: Context) => {
						closes++;
						return close(ctx);
					},
				}),
			};
		};
		try {
			await fn(() => closes);
		} finally {
			at.env.openBinaryReader = original;
		}
	}

	it("closes the reader once when reading its size fails (astra round 2, must 3)", async () => {
		const ann = await person("Ann");
		const failing = (reader: BinaryReader) =>
			Object.assign(Object.create(reader) as BinaryReader, {
				info: async () => ({ ok: false as const, error: new FileError("unknown", "metadata I/O") }),
			});
		await readers(failing, async (closes) => {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
				assert.equal((await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx)).kind, "error");
				assert.equal(closes(), 1);
			});
			assert.equal(closes(), 1, "once, also when the request ends");
		});
	});

	it("closes a paused download's reader when Browse is withheld, without another read (astra round 2, must 2)", async () => {
		const ann = await person("Ann");
		await readers(
			(reader) => reader,
			async (closes) => {
				await holding(ann, nycode, async (f, ctx) => {
					const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
					assert.equal((await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx)).kind, "bytes");
					await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
					await until(f.state, () => f.open === undefined, within("Browse withheld", ctx));
					await eventually(
						async () => closes(),
						(n) => n === 1,
					);
				});
			},
		);
	});

	it("closes a paused download's reader when the machine is withheld from the person (must 2)", async () => {
		const ann = await person("Ann");
		await readers(
			(reader) => reader,
			async (closes) => {
				await holding(ann, nycode, async (f, ctx) => {
					const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
					const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
					assert.equal(response.kind, "bytes");
					await grant(nycode, machine, { kind: "person", person: ann.id }, [OPEN], false);
					await eventually(
						async () => closes(),
						(n) => n === 1,
					);
					if (response.kind === "bytes") await assert.rejects(response.read(0, 2, ctx));
				});
			},
		);
	});

	it("removes a stalled upload's staged file when Edit is withheld, without another piece (astra round 2, must 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: join(root, "inert") }, ctx);
			const entered = Promise.withResolvers<void>();
			const finish = Promise.withResolvers<void>();
			const stalled = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("before the pause");
					entered.resolve();
					await finish.promise;
				},
			} as unknown as HttpRequest;
			const submitting = route(`PUT ${UPLOAD_PATH}`)(stalled, ctx);
			try {
				await entered.promise;
				assert.equal((await readdir(root)).length, 3, "the staged file is there");
				await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"], false);
				await eventually(
					async () => (await readdir(root)).sort(),
					(names) => names.join() === "README.md,src",
				);
				assert.deepEqual(await submitting, { kind: "error", status: 403 }, "answered before the body ends");
			} finally {
				finish.resolve();
			}
		});
	});

	it("refuses an upload once the machine is withheld from the person, and lands nothing (must 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: join(root, "draft") }, ctx);
			const revoking = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("a");
					await grant(nycode, machine, { kind: "person", person: ann.id }, [OPEN], false);
					yield Buffer.from("b");
				},
			} as unknown as HttpRequest;
			assert.deepEqual(await route(`PUT ${UPLOAD_PATH}`)(revoking, ctx), { kind: "error", status: 403 });
		});
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});

	it("uploads to a long valid name: the staged file's name is its own (astra round 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const path = join(root, "x".repeat(220));
		await writeFile(path, "old");
		await holding(ann, nycode, async (f, ctx) => {
			assert.equal((await upload(f, path, [Buffer.from("new")], ctx)).kind, "json");
		});
		assert.equal(await readFile(path, "utf8"), "new");
	});

	it("stages at 0600, keeps a replaced file's bits without setuid, and gives a new file the default (must 4)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const script = join(root, "build");
		await writeFile(script, "old");
		await chmod(script, 0o4750);
		const fresh = join(root, "fresh");
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: script }, ctx);
			const staged: number[] = [];
			const watching = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("new");
					for (const name of await readdir(root)) {
						if (name.startsWith(".p3-upload-")) staged.push((await lstat(join(root, name))).mode & 0o7777);
					}
				},
			} as unknown as HttpRequest;
			assert.equal((await route(`PUT ${UPLOAD_PATH}`)(watching, ctx)).kind, "json");
			assert.deepEqual(staged, [0o600]);
			assert.equal((await upload(f, fresh, [Buffer.from("x")], ctx)).kind, "json");
		});
		assert.equal((await lstat(script)).mode & 0o7777, 0o750);
		assert.equal((await lstat(fresh)).mode & 0o7777, 0o666 & ~process.umask());
	});

	it("removes an interrupted upload's staged file after its folder was renamed (astra round 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const folder = join(root, "notes");
		const moved = join(root, "renamed");
		await mkdir(folder);
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: join(folder, "draft") }, ctx);
			const interrupted = {
				...request(url, "PUT"),
				body: async function* () {
					yield Buffer.from("new");
					await f.rename!({ machine, from: folder, to: moved }, ctx);
					throw new Error("end of connection");
				},
			} as unknown as HttpRequest;
			await assert.rejects(route(`PUT ${UPLOAD_PATH}`)(interrupted, ctx), /end of connection/);
		});
		assert.deepEqual(await readdir(moved), []);
	});

	/** A staged file left as a crash leaves one (remembered as made before this process started): it and its row. */
	async function crashLeft(text: string) {
		const at = await hostOf();
		const staged = (await at.stageFile(root, context)) as { ok: true; value: StagedFile };
		assert.ok(staged.ok);
		const file = staged.value;
		must(await file.write(Buffer.from(text), context));
		const staging = await t.host.get(StagingStore, {}, context);
		const id = await staging.remember({ machine, path: file.path, identity: file.identity, at: 1 }, context);
		return { at, file, staging, id, before: Math.floor(performance.timeOrigin) };
	}

	it("removes the staged files an earlier server process left, at the next upload to the machine (should 8)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const { file, staging, id, before } = await crashLeft("a crash's partial");
		assert.deepEqual(await staging.stale({ machine, before }, context), [
			{ id, path: file.path, identity: file.identity },
		]);
		await holding(ann, nycode, async (f, ctx) => {
			assert.equal((await upload(f, join(root, "new"), [Buffer.from("x")], ctx)).kind, "json");
		});
		await assert.rejects(lstat(file.path), { code: "ENOENT" });
		assert.deepEqual(await staging.stale({ machine, before }, context), []);
		await file.discard(context);
	});

	it("never removes a file that took a crash's staged file's place, and forgets the row (astra round 3, must 3)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const { file, staging, before } = await crashLeft("a crash's partial");
		// Made while the staged file still was: another inode.
		await writeFile(join(root, "own"), "someone's own file");
		await rm(file.path);
		await rename(join(root, "own"), file.path);
		await holding(ann, nycode, async (f, ctx) => {
			assert.equal((await upload(f, join(root, "new"), [Buffer.from("x")], ctx)).kind, "json");
		});
		assert.equal(await readFile(file.path, "utf8"), "someone's own file");
		assert.deepEqual(await staging.stale({ machine, before }, context), []);
		await file.discard(context);
	});

	it("keeps the row of a staged file whose removal failed, for the next sweep (astra round 3, must 3)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const { at, file, staging, id, before } = await crashLeft("a crash's partial");
		const removeStaged = at.removeStaged;
		at.removeStaged = async () => ({ ok: false, error: new FileError("unknown", "simulated temporary failure") });
		try {
			await holding(ann, nycode, async (f, ctx) => {
				assert.equal((await upload(f, join(root, "new"), [Buffer.from("x")], ctx)).kind, "json");
			});
		} finally {
			at.removeStaged = removeStaged;
		}
		assert.equal(await readFile(file.path, "utf8"), "a crash's partial");
		assert.deepEqual(await staging.stale({ machine, before }, context), [
			{ id, path: file.path, identity: file.identity },
		]);
		await file.discard(context);
	});

	it("keeps the row of an upload whose discard failed (astra round 3, must 3)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const at = await hostOf();
		const stage = at.stageFile;
		at.stageFile = async (folder, ctx) => {
			const made = await stage(folder, ctx);
			if (!made.ok) return made;
			// The real discard runs (the file is closed), and is answered as failed.
			const discard = made.value.discard;
			return {
				ok: true,
				value: {
					...made.value,
					discard: async (c) => {
						await discard(c);
						return { ok: false, error: new FileError("unknown", "simulated") };
					},
				},
			};
		};
		try {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.upload!({ machine, path: join(root, "draft") }, ctx);
				const broken = {
					...request(url, "PUT"),
					body: async function* () {
						yield Buffer.from("a");
						throw new Error("the browser went away");
					},
				} as unknown as HttpRequest;
				await assert.rejects(route(`PUT ${UPLOAD_PATH}`)(broken, ctx), /went away/);
			});
		} finally {
			at.stageFile = stage;
		}
		const staging = await t.host.get(StagingStore, {}, context);
		const rows = await staging.stale({ machine, before: Date.now() + 1000 }, context);
		assert.equal(rows.length, 1, "the row stays for a later sweep");
	});

	it("lets the body go when writing a piece fails (astra round 3, must 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const at = await hostOf();
		const stage = at.stageFile;
		at.stageFile = async (folder, ctx) => {
			const made = await stage(folder, ctx);
			if (!made.ok) return made;
			return {
				ok: true,
				value: { ...made.value, write: async () => ({ ok: false, error: new FileError("unknown", "disk full") }) },
			};
		};
		let released = 0;
		try {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.upload!({ machine, path: join(root, "draft") }, ctx);
				const failing = {
					...request(url, "PUT"),
					body: async function* () {
						try {
							yield Uint8Array.of(1);
							yield Uint8Array.of(2);
						} finally {
							released++;
						}
					},
				} as unknown as HttpRequest;
				assert.equal((await route(`PUT ${UPLOAD_PATH}`)(failing, ctx)).kind, "error");
			});
		} finally {
			at.stageFile = stage;
		}
		assert.equal(released, 1, "the producer's cleanup ran");
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});

	it("lets a stalled body go once its read settles, after a loss answered the refusal (astra round 3, must 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		let released = 0;
		const resume = Promise.withResolvers<void>();
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path: join(root, "inert") }, ctx);
			const entered = Promise.withResolvers<void>();
			const stalled = {
				...request(url, "PUT"),
				body: async function* () {
					try {
						yield Buffer.from("before the pause");
						entered.resolve();
						await resume.promise;
						yield Buffer.from("never written");
					} finally {
						released++;
					}
				},
			} as unknown as HttpRequest;
			const submitting = route(`PUT ${UPLOAD_PATH}`)(stalled, ctx);
			await entered.promise;
			await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"], false);
			assert.deepEqual(await submitting, { kind: "error", status: 403 });
			assert.equal(released, 0, "the read still waits");
		});
		resume.resolve();
		await eventually(
			() => released,
			(count) => count === 1,
		);
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});

	it("ends a download's read under way when Browse is withheld (astra round 3, must 1)", async () => {
		const ann = await person("Ann");
		const reading = Promise.withResolvers<void>();
		const waiting = (reader: BinaryReader) =>
			Object.assign(Object.create(reader) as BinaryReader, {
				read: (_offset: number, _length: number, ctx: Context) =>
					new Promise((resolve) => {
						reading.resolve();
						ctx.abortSignal?.addEventListener(
							"abort",
							() => resolve({ ok: false, error: new FileError("aborted", "aborted") }),
							{ once: true },
						);
					}),
			});
		await readers(waiting, async () => {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
				const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
				assert.equal(response.kind, "bytes");
				if (response.kind !== "bytes") return;
				const piece = response.read(0, 2, ctx);
				await reading.promise;
				await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
				await assert.rejects(deadline(piece));
			});
		});
	});

	it("cuts a write under way when Edit is withheld, and answers at once (astra round 4, must 1)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const at = await hostOf();
		const stage = at.stageFile;
		const writing = Promise.withResolvers<void>();
		let cut = false;
		at.stageFile = async (folder, ctx) => {
			const made = await stage(folder, ctx);
			if (!made.ok) return made;
			// A write that waits until its context aborts (a machine that takes the bytes slowly).
			const write = async (_bytes: Uint8Array, c: Context) => {
				writing.resolve();
				await new Promise<void>((resolve) =>
					c.abortSignal?.addEventListener("abort", () => resolve(), { once: true }),
				);
				cut = true;
				return { ok: false as const, error: new FileError("aborted", "aborted") };
			};
			return { ok: true, value: { ...made.value, write } };
		};
		try {
			await holding(ann, nycode, async (f, ctx) => {
				const submitting = upload(f, join(root, "slow"), [Buffer.from("a")], ctx);
				await writing.promise;
				await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"], false);
				assert.deepEqual(await deadline(submitting), { kind: "error", status: 403 });
				assert.equal(cut, true);
			});
		} finally {
			at.stageFile = stage;
		}
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});

	it("refuses a piece a reader answered after Browse was withheld, and closes it (opus round 4, S1)", async () => {
		const ann = await person("Ann");
		const reading = Promise.withResolvers<void>();
		const answer = Promise.withResolvers<void>();
		// A reader that does not notice the abort: it answers bytes once let go.
		const deaf = (reader: BinaryReader) =>
			Object.assign(Object.create(reader) as BinaryReader, {
				read: async () => {
					reading.resolve();
					await answer.promise;
					return { ok: true as const, value: Buffer.from("# ") };
				},
			});
		await readers(deaf, async (closes) => {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.open!({ machine, path: join(root, "README.md") }, ctx);
				const response = await route(`GET ${DOWNLOAD_PATH}`)(request(url, "GET"), ctx);
				assert.equal(response.kind, "bytes");
				if (response.kind !== "bytes") return;
				const piece = response.read(0, 2, ctx);
				await reading.promise;
				await grant(nycode, files, { kind: "person", person: ann.id }, ["browse"], false);
				await until(f.state, () => f.open === undefined, within("Browse withheld", ctx));
				answer.resolve();
				await assert.rejects(deadline(piece));
				assert.equal(closes(), 1);
			});
		});
	});

	it("lands nothing when Edit is withheld while the final path is resolved (opus round 4, S1)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const at = await hostOf();
		const canonical = at.env.canonicalPath.bind(at.env);
		const resolving = Promise.withResolvers<void>();
		const resume = Promise.withResolvers<void>();
		let hold = false;
		at.env.canonicalPath = async (path, ctx) => {
			if (hold) {
				hold = false;
				resolving.resolve();
				await resume.promise;
			}
			return canonical(path, ctx);
		};
		const target = join(root, "landed");
		try {
			await holding(ann, nycode, async (f, ctx) => {
				const { url } = await f.upload!({ machine, path: target }, ctx);
				const body = {
					...request(url, "PUT"),
					body: async function* () {
						yield Buffer.from("new");
						// The next resolve is the final path's, after the body.
						hold = true;
					},
				} as unknown as HttpRequest;
				const submitting = route(`PUT ${UPLOAD_PATH}`)(body, ctx);
				await resolving.promise;
				await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"], false);
				await until(f.state, () => f.upload === undefined, within("Edit withheld", ctx));
				resume.resolve();
				assert.deepEqual(await deadline(submitting), { kind: "error", status: 403 });
			});
		} finally {
			at.env.canonicalPath = canonical;
		}
		await assert.rejects(lstat(target), { code: "ENOENT" });
		assert.deepEqual((await readdir(root)).sort(), ["README.md", "src"]);
	});

	it("forgets the row of a staged file discarded before its row was written (opus round 4, S1)", async () => {
		const remembered = Promise.withResolvers<string>();
		const calls: string[] = [];
		const staging = {
			remember: () => {
				calls.push("remember");
				return remembered.promise;
			},
			forget: async ({ id }: { id: string }) => void calls.push(`forget ${id}`),
		} as unknown as Reference<typeof StagingStore>;
		const file = {
			path: "/p",
			identity: "i",
			discard: async () => ({ ok: true as const, value: "removed" as const }),
		} as unknown as StagedFile;
		const job = owned(file, machine, staging);
		const discarding = job.discard();
		await new Promise<void>((resolve) => setImmediate(resolve));
		assert.deepEqual(calls, ["remember"], "the discard waits for the row");
		remembered.resolve("row-1");
		await discarding;
		await job.discard();
		assert.deepEqual(calls, ["remember", "forget row-1"], "forgotten once");
	});

	it("takes raw bytes, bounded by the upload's limit (astra round 2)", async () => {
		const ann = await person("Ann");
		await grant(nycode, files, { kind: "person", person: ann.id }, ["edit"]);
		const path = join(root, "raw");
		const raw = Uint8Array.of(0xff, 0, 63, 128, 10);
		await holding(ann, nycode, async (f, ctx) => {
			const { url } = await f.upload!({ machine, path }, ctx);
			const bounded = {
				...request(url, "PUT"),
				body: async function* (limit?: number) {
					assert.equal(limit, 2 * 1024 ** 3);
					yield raw;
				},
			} as unknown as HttpRequest;
			assert.equal((await route(`PUT ${UPLOAD_PATH}`)(bounded, ctx)).kind, "json");
		});
		assert.deepEqual(await readFile(path), Buffer.from(raw));
	});
});
