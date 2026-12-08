import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { CHAT_PARTICIPANT, Chat } from "../../../plugins/chat/contract.ts";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import type { Host } from "../../../src/runtime/chord.ts";
import { clientHost, holdWith, poll, until } from "../helpers.ts";
import {
	contractSource,
	DEV_CASE,
	facetSource,
	localOwners,
	Probe,
	patched,
	pluginPackage,
	reloadCli,
} from "./shared/dev-reload.ts";

test("forced restarts reap locked workers before resuming their stores and end a hung reload", DEV_CASE, async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "p2-dev-forced-restart-"));
	const project = join(directory, "apps/p2");
	const dataDir = join(directory, "data");
	await mkdir(join(project, "scripts"), { recursive: true });
	for (const name of ["src", "plugins", "public"])
		await cp(new URL(`../../../${name}`, import.meta.url), join(project, name), { recursive: true });
	for (const name of ["package.json", "tsconfig.json"])
		await copyFile(new URL(`../../../${name}`, import.meta.url), join(project, name));
	for (const script of ["dev.mjs", "reload.mjs"])
		await copyFile(new URL(`../../../scripts/${script}`, import.meta.url), join(project, "scripts", script));
	await symlink(new URL("../../../node_modules", import.meta.url).pathname, join(project, "node_modules"));
	for (const name of ["packages", "node_modules", "tsconfig.json", "tsconfig.base.json"])
		await symlink(new URL(`../../../../../${name}`, import.meta.url).pathname, join(directory, name));

	// The old server misses its shutdown deadline before SessionHosts.close, and its worker ignores IPC disconnect.
	// This reproduces a detached lock owner that only the supervisor can reap. And a dev command the server never
	// answers, for the restart that ends it.
	const serverEntry = join(project, "src/hosts/server.ts");
	const hangOnce = (flag: string) =>
		`if (testExists(join(dataDir, "${flag}"))) { testRm(join(dataDir, "${flag}")); await new Promise<void>(() => {}); }`;
	await writeFile(
		serverEntry,
		patched(
			patched(
				`import { existsSync as testExists, rmSync as testRm } from "node:fs";\n${await readFile(serverEntry, "utf8")}`,
				"await workers.close(BACKGROUND_CONTEXT);",
				`${hangOnce("test-hang-close")}\n\t\t\t\tawait workers.close(BACKGROUND_CONTEXT);`,
			),
			"result = await execute(parseDevCommand(message.command));",
			`${hangOnce("test-hang-reload")}\n\t\t\t\t\tresult = await execute(parseDevCommand(message.command));`,
		),
	);
	const workerEntry = join(project, "src/hosts/worker.ts");
	await writeFile(
		workerEntry,
		(await readFile(workerEntry, "utf8")).replace('process.once("disconnect", () => void stop());', ""),
	);
	const probeDirectory = join(project, "plugins/dev-probe");
	await mkdir(join(probeDirectory, "nested"), { recursive: true });
	await pluginPackage(probeDirectory);
	await writeFile(join(probeDirectory, "contract.ts"), contractSource);
	await writeFile(join(probeDirectory, "nested/label.ts"), 'export const label = "forced-restart";');
	await writeFile(join(probeDirectory, "worker.ts"), facetSource("worker"));

	const environment = {
		...process.env,
		PORT: "0",
		P2_FAKE: "1",
		P2_RADIUS: "0",
		P2_DATA_DIR: dataDir,
		P2_DEV_RESUME: "[]",
	};
	const child = spawn(process.execPath, ["--import", "./src/source.ts", "scripts/dev.mjs"], {
		cwd: project,
		stdio: ["ignore", "pipe", "pipe"],
		env: environment,
	});
	let log = "";
	child.stdout.on("data", (chunk: Buffer) => {
		log += chunk.toString();
	});
	child.stderr.on("data", (chunk: Buffer) => {
		log += chunk.toString();
	});
	// A case that timed out never reaches its catch: its dev server's log is printed then.
	t.signal.addEventListener("abort", () => console.error(log));
	const ports = () => [...log.matchAll(/p2: http:\/\/127\.0\.0\.1:(\d+)/g)].map((match) => Number(match[1]));
	let browser: Host | undefined;
	let oldWorkerPid: number | undefined;
	try {
		await poll(() => ports().length === 1, "initial server");
		const ownerOf = localOwners(dataDir);
		browser = clientHost(await ownerOf(ports()[0]!));
		const sessions = await holdWith(browser, Sessions, {}, ...SESSIONS_OWNER);
		const session = await sessions.create({ cwd: directory }, BACKGROUND_CONTEXT);
		const probe = browser.hold(Probe, { session: session.id }, BACKGROUND_CONTEXT);
		const oldPid = await probe.pid(BACKGROUND_CONTEXT);
		oldWorkerPid = oldPid;
		const chat = await holdWith(browser, Chat, { session: session.id, conversation: 1 }, ...CHAT_PARTICIPANT);
		await chat.send({ text: "forced-restart-persisted", requestId: "forced-restart" }, BACKGROUND_CONTEXT);
		await until(chat.view, (value) =>
			Boolean(value?.entries.some((entry) => JSON.stringify(entry.model).includes("forced-restart-persisted"))),
		);

		// An unrelated server never waits for or steals a live data-directory lock.
		const contender = spawn(process.execPath, ["--import", "./src/source.ts", "src/hosts/server.ts"], {
			cwd: project,
			stdio: ["ignore", "pipe", "pipe"],
			env: { ...environment, P2_DEV: "0" },
		});
		let contenderLog = "";
		contender.stdout.on("data", (chunk: Buffer) => {
			contenderLog += chunk.toString();
		});
		contender.stderr.on("data", (chunk: Buffer) => {
			contenderLog += chunk.toString();
		});
		const [code] = (await once(contender, "close")) as [number | null];
		assert.notEqual(code, 0);
		assert.match(contenderLog, /Another p2 server uses /);

		await writeFile(join(dataDir, "test-hang-close"), "hang once");
		child.kill("SIGUSR2");
		await poll(() => ports().length === 2, "replacement server");
		await browser.close(BACKGROUND_CONTEXT);
		browser = clientHost(await ownerOf(ports()[1]!));
		const replacement = browser.hold(Probe, { session: session.id }, BACKGROUND_CONTEXT);
		assert.notEqual(await replacement.pid(BACKGROUND_CONTEXT), oldPid);
		await poll(() => {
			try {
				process.kill(oldPid, 0);
				return false;
			} catch {
				return true;
			}
		}, "old worker process exit");
		const restored = await holdWith(browser, Chat, { session: session.id, conversation: 1 }, ...CHAT_PARTICIPANT);
		const view = await until(restored.view, (value) =>
			Boolean(value?.entries.some((entry) => JSON.stringify(entry.model).includes("forced-restart-persisted"))),
		);
		assert.equal(view?.entries.filter((entry) => entry.kind === "p2.input").length, 1);
		assert.doesNotMatch(log, /cannot resume .*locked/);

		// No command has a deadline, and a restart is always taken: it ends a reload the server never answers.
		await writeFile(join(dataDir, "test-hang-reload"), "hang once");
		const hung = reloadCli(project, dataDir);
		await poll(
			async () => !(await stat(join(dataDir, "test-hang-reload")).catch(() => undefined)),
			"the reload sent",
		);
		const restarted = await reloadCli(project, dataDir, ["--restart"]);
		assert.equal(restarted.code, 0, restarted.output);
		assert.match(restarted.output, /Restarted server/);
		const ended = await hung;
		assert.equal(ended.code, 1);
		assert.match(ended.output, /Reload refused: Dev server exited/);
		await poll(() => ports().length === 3, "the restart's server");
	} catch (error) {
		console.error(log);
		throw error;
	} finally {
		await browser?.close(BACKGROUND_CONTEXT);
		if (child.exitCode === null && child.signalCode === null) {
			const closed = once(child, "close");
			child.kill("SIGTERM");
			await closed;
		}
		if (oldWorkerPid !== undefined) {
			try {
				process.kill(-oldWorkerPid, "SIGKILL");
			} catch {
				// The fixed supervisor already reaped it.
			}
		}
		await rm(directory, { recursive: true, force: true });
	}
});
