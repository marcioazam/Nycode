// Prompt resources: the app guide, global and project AGENTS.md and skills reach the model, and edits apply live.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import type { ConversationId, ConversationView } from "@nycode/durable";
import type { ExecutionEnv } from "@nycode/durable/env";
import { NodeExecutionEnv } from "@nycode/durable/env/node";
import { BACKGROUND_CONTEXT, Session } from "@p2/app/v1";
import { type HarnessParts, type Location, SessionLocation, type WorkerParts } from "@p2/app/v1/worker";
import { CHAT_PARTICIPANT, Chat, type ChatParticipant } from "../../../plugins/chat/contract.ts";
import { PromptResources } from "../../../plugins/prompt/contract.ts";
import promptWorker from "../../../plugins/prompt/worker.ts";
import { SESSIONS_OWNER, SessionLock, Sessions } from "../../../plugins/sessions/contract.ts";
import { SERVER } from "../../../src/runtime/principals.ts";
import {
	APP,
	type Fixture,
	holdWith,
	memoryLinkPair,
	startFixture,
	TEST,
	testHost,
	until,
	workerFacet,
} from "../helpers.ts";

/** The system sections in effect: the latest value of each, replayed from `nycode.system` entries. */
function sections(view: ConversationView | null | undefined): Record<string, string> {
	const result: Record<string, string> = {};
	for (const entry of view?.entries ?? []) {
		for (const message of entry.model ?? []) {
			if (message.role !== "system") continue;
			for (const [key, value] of Object.entries(
				(message as { sections?: Record<string, string | null> }).sections ?? {},
			)) {
				if (value === null) delete result[key];
				else result[key] = value;
			}
		}
	}
	return result;
}

describe("prompt resources (fake provider)", () => {
	let fixture: Fixture;
	let chat: ChatParticipant;
	let session: string;

	before(async () => {
		fixture = await startFixture();
		await mkdir(fixture.dataDir, { recursive: true });
		await writeFile(join(fixture.dataDir, "AGENTS.md"), "Global rule: be brief.");
		await writeFile(join(fixture.workspace, "AGENTS.md"), "Project rule: use tabs.");
		await mkdir(join(fixture.dataDir, "skills", "deploy"), { recursive: true });
		await writeFile(
			join(fixture.dataDir, "skills", "deploy", "SKILL.md"),
			"---\nname: deploy\ndescription: Deploys the app.\n---\nRun the deploy script.",
		);
		await mkdir(join(fixture.workspace, ".nycode", "skills", "lint"), { recursive: true });
		await writeFile(
			join(fixture.workspace, ".nycode", "skills", "lint", "SKILL.md"),
			"---\nname: lint\ndescription: Lints the project.\n---\nRun the project linter.",
		);
		await mkdir(join(fixture.dataDir, "prompts"), { recursive: true });
		await writeFile(join(fixture.dataDir, "prompts", "global-tpl.md"), "Global template body: $1");
		await mkdir(join(fixture.workspace, ".nycode", "prompts"), { recursive: true });
		await writeFile(join(fixture.workspace, ".nycode", "prompts", "project-tpl.md"), "Project template body: $1");
		const owner = fixture.browser();
		session = (
			await (
				await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER)
			).create({ cwd: fixture.workspace }, BACKGROUND_CONTEXT)
		).id;
		chat = await holdWith(owner, Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);
	});

	after(async () => {
		await fixture?.close();
	});

	it("puts the app guide, instructions and skills into the system prompt", async () => {
		await chat.send({ text: "hello", requestId: "1" }, BACKGROUND_CONTEXT);
		const view = await until(chat.view, (value) => Boolean(sections(value)["agents-md"]));
		const prompt = sections(view);
		assert.match(prompt.app ?? "", /running inside Nycode \(p2/);
		assert.match(prompt.app ?? "", new RegExp(fixture.dataDir.replaceAll("/", "\\/")));
		assert.match(prompt["agents-md"] ?? "", /Global rule: be brief\.[\s\S]*Project rule: use tabs\./);
		assert.match(prompt.skills ?? "", /<name>deploy<\/name><description>Deploys the app\.<\/description>/);
		assert.match(prompt.preamble ?? "", /coding assistant/);
	});

	it("applies edits without restarting the worker", async () => {
		await writeFile(join(fixture.workspace, "AGENTS.md"), "Project rule: use spaces.");
		// The watch reloads; the next generation renders the new text.
		await new Promise((resolve) => setTimeout(resolve, 500));
		await chat.send({ text: "again", requestId: "2" }, BACKGROUND_CONTEXT);
		await until(chat.view, (value) => /use spaces/.test(sections(value)["agents-md"] ?? ""));
	});

	it("leaves the owner's global instructions and skills out of a locked session that did not pick them", async () => {
		const locks = await holdWith(fixture.browser(), SessionLock, {}, "locks", "set");
		await locks.set(
			{ session, lock: { mcp: [], projectMcp: false, instructions: false, capabilities: [] } },
			BACKGROUND_CONTEXT,
		);
		await new Promise((resolve) => setTimeout(resolve, 500));
		await chat.send({ text: "locked", requestId: "3" }, BACKGROUND_CONTEXT);
		const view = await until(chat.view, (value) => !/Global rule/.test(sections(value)["agents-md"] ?? "x"));
		const prompt = sections(view);
		assert.match(prompt["agents-md"] ?? "", /Project rule/);
		assert.doesNotMatch(prompt.skills ?? "", /deploy/);
		await locks.set({ session, lock: null }, BACKGROUND_CONTEXT);
	});

	it("hides and refuses to expand global skills and templates in a locked session with instructions:false", async () => {
		const owner = fixture.browser();
		const locks = await holdWith(owner, SessionLock, {}, "locks", "set");
		const resources = await holdWith(owner, PromptResources, { session, conversation: 1 });
		try {
			await until(
				resources.templates,
				(items) =>
					items.some((item) => item.name === "global-tpl") && items.some((item) => item.name === "project-tpl"),
			);
			await until(
				resources.skills,
				(items) => items.some((item) => item.name === "deploy") && items.some((item) => item.name === "lint"),
			);
			assert.equal(
				(await resources.expand({ text: "/global-tpl hi" }, BACKGROUND_CONTEXT)).text,
				"Global template body: hi",
			);

			await locks.set(
				{ session, lock: { mcp: [], projectMcp: false, instructions: false, capabilities: [] } },
				BACKGROUND_CONTEXT,
			);
			const lockedTemplates = await until(
				resources.templates,
				(items) => !items.some((item) => item.name === "global-tpl"),
			);
			assert.deepEqual(
				lockedTemplates.map((item) => item.name),
				["project-tpl"],
			);
			const lockedSkills = await until(resources.skills, (items) => !items.some((item) => item.name === "deploy"));
			assert.deepEqual(
				lockedSkills.map((item) => item.name),
				["lint"],
			);

			assert.deepEqual(await resources.expand({ text: "/global-tpl secret" }, BACKGROUND_CONTEXT), {
				text: "/global-tpl secret",
			});
			assert.deepEqual(await resources.expand({ text: "/skill:deploy" }, BACKGROUND_CONTEXT), {
				text: "/skill:deploy",
			});
			assert.equal(
				(await resources.expand({ text: "/project-tpl ok" }, BACKGROUND_CONTEXT)).text,
				"Project template body: ok",
			);
			const lintExpanded = await resources.expand({ text: "/skill:lint" }, BACKGROUND_CONTEXT);
			assert.deepEqual(lintExpanded.skill, { name: "lint" });
			assert.match(lintExpanded.text, /Run the project linter\./);

			await locks.set(
				{ session, lock: { mcp: [], projectMcp: false, instructions: true, capabilities: [] } },
				BACKGROUND_CONTEXT,
			);
			await until(resources.templates, (items) => items.some((item) => item.name === "global-tpl"));
			assert.equal(
				(await resources.expand({ text: "/global-tpl back" }, BACKGROUND_CONTEXT)).text,
				"Global template body: back",
			);
		} finally {
			await locks.set({ session, lock: null }, BACKGROUND_CONTEXT);
		}
	});
});

describe("prompt worker startup load gating", () => {
	it("waits for the first local prompt-resource load in expand while staying non-blocking for remote conversations", async (t) => {
		const root = await mkdtemp(join(tmpdir(), "p2-prompt-expand-"));
		t.after(() => rm(root, { recursive: true, force: true }));
		const dataDir = join(root, "data");
		const cwd = join(root, "workspace");
		await mkdir(join(dataDir, "prompts"), { recursive: true });
		await mkdir(cwd, { recursive: true });
		await writeFile(join(dataDir, "prompts", "greet.md"), "Hello $1!");

		let releaseLocal!: () => void;
		const localGate = new Promise<void>((resolve) => {
			releaseLocal = resolve;
		});
		let localListStarted!: () => void;
		const localListBegan = new Promise<void>((resolve) => {
			localListStarted = resolve;
		});
		let blockedLocalOnce = false;
		const realLocal = new NodeExecutionEnv({ cwd });
		const delayedLocal: ExecutionEnv = Object.create(realLocal, {
			listDir: {
				value: async (path: string, context: Parameters<ExecutionEnv["listDir"]>[1]) => {
					if (!blockedLocalOnce) {
						blockedLocalOnce = true;
						localListStarted();
						await localGate;
					}
					return realLocal.listDir(path, context);
				},
			},
		});

		let releaseRemote!: () => void;
		const remoteGate = new Promise<void>((resolve) => {
			releaseRemote = resolve;
		});
		const delayedRemote: ExecutionEnv = Object.create(realLocal, {
			absolutePath: {
				value: async () => {
					await remoteGate;
					return { ok: true as const, value: cwd };
				},
			},
		});

		const sessionLocation = { env: null as string | null, cwd };
		const remoteLocation = { env: "remote-box", cwd: "/remote" };
		const server = await testHost({
			facets: [],
			// The worker's tick grants `lock`, a state member: the stub serves it as a cell.
			stubs: [[SessionLock, (_params, _principal, self) => ({ lock: self.state(null) }), ["worker"]]],
		});
		const fixture = await testHost({
			kind: "worker",
			address: Session({ id: "s1" }),
			facets: [
				workerFacet({
					worker: {
						init: { app: APP, dataDir } as WorkerParts["init"],
						location: new SessionLocation(sessionLocation),
					},
					harness: {
						environments: {
							session: sessionLocation,
							locate: async (id: ConversationId) => (id === 2 ? remoteLocation : sessionLocation),
							at: async (at: Location) => (at.env ? delayedRemote : delayedLocal),
						},
					} as unknown as HarnessParts,
				}),
				promptWorker,
			],
		});
		const [down, up] = memoryLinkPair();
		server.host.accept(down, { principal: { kind: "worker", session: "s1", generation: 1 } }, TEST);
		fixture.host.connect(up, { principal: SERVER }, TEST);
		t.after(async () => {
			releaseLocal();
			releaseRemote();
			await fixture.close();
			await server.close();
		});

		const owner = fixture.client({ kind: "owner", access: "local" });
		const localResources = await holdWith(owner, PromptResources, { session: "s1", conversation: 1 });
		await localListBegan;

		let settled = false;
		const expanding = localResources.expand({ text: "/greet world" }, TEST).then((result) => {
			settled = true;
			return result;
		});
		await new Promise((resolve) => setTimeout(resolve, 30));
		assert.equal(settled, false, "local expand must wait for the first prompt-resource load");
		releaseLocal();
		assert.deepEqual(await expanding, { text: "Hello world!" });

		// Remote environments stay non-blocking: expand resolves immediately even while initial remote load is pending.
		const remoteResources = await holdWith(owner, PromptResources, { session: "s1", conversation: 2 });
		assert.deepEqual(await remoteResources.expand({ text: "/greet remote" }, TEST), { text: "/greet remote" });
	});
});
