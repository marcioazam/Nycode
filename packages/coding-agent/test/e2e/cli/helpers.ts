// Shared by the G1 scenarios: a shell gate that holds a tool call open until the test releases it.
import { existsSync, readdirSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { jsonLines, runCli, waitFor } from "../support/cli.ts";
import type { Sandbox } from "../support/sandbox.ts";

/** A bash command that blocks on a FIFO in the work dir until `openGate` writes to it, then prints GOT-go. */
export const GATE_COMMAND = "mkfifo gate; read -r X < gate; echo GOT-$X";

/** Releases the tool call blocked on GATE_COMMAND: waits for the FIFO, then writes one line into it. */
export async function openGate(box: Sandbox): Promise<void> {
	const fifo = join(box.work, "gate");
	await waitFor("the gate FIFO", () => {
		try {
			return statSync(fifo).isFIFO();
		} catch {
			return false;
		}
	});
	await writeFile(fifo, "go\n");
}

/** Settings that let the model run bash without a permission prompt. */
export const ALLOW_BASH = { permissions: { allow: ["Bash"] } };

/** Awaits `probe` until it returns a truthy value; a condition wait with a deadline for async checks (CLI calls). */
export async function eventually<T>(
	what: string,
	probe: () => Promise<T | undefined | null | false>,
	timeoutMs = 30_000,
): Promise<T> {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const value = await probe();
		if (value) return value;
		if (Date.now() > deadline) throw new Error(`timeout after ${timeoutMs} ms waiting for ${what}`);
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
}

/** A local package that registers the slash command `pkgcmd`, written under `<work>/<dir>`; returns its path. */
export function writePackage(box: Sandbox, dir = "pkg"): string {
	box.write(
		`${dir}/package.json`,
		JSON.stringify({ name: "e2e-pkg", version: "1.0.0", nycode: { extensions: ["./extensions"] } }),
	);
	box.write(
		`${dir}/extensions/hello.ts`,
		`export default (nycode) => nycode.registerCommand("pkgcmd", { description: "from package", handler: async () => {} });\n`,
	);
	return join(box.work, dir);
}

/** Names of the commands `--mode rpc` reports (get_commands), read in one short run. */
export async function commandNames(box: Sandbox): Promise<string[]> {
	const run = await runCli(box, ["--mode", "rpc", "--no-session"], {
		input: `${JSON.stringify({ type: "get_commands", id: "names" })}\n`,
	});
	const response = jsonLines(run.stdout).find((r) => r.type === "response" && r.id === "names");
	const data = response?.data as { commands: { name: string }[] } | undefined;
	if (!data) throw new Error(`no get_commands response\n${run.stderr}`);
	return data.commands.map((c) => c.name);
}

/** Every file under the sandbox's default session directory. */
export function sessionFiles(box: Sandbox): string[] {
	const root = join(box.agentDir, "sessions");
	if (!existsSync(root)) return [];
	return readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name));
}
