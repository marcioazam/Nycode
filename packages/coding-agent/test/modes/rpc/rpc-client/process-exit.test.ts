import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { RpcClient } from "../../../../src/modes/rpc/client/rpc-client.ts";

const tempDirs: string[] = [];

function writeChildScript(contents: string): string {
	const dir = mkdtempSync(join(tmpdir(), "nycode-rpc-client-exit-"));
	tempDirs.push(dir);
	const path = join(dir, "child.mjs");
	writeFileSync(path, contents);
	return path;
}

function initializeThenExitScript(code: number): string {
	return `
let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
	buf += chunk;
	const lines = buf.split("\\n");
	buf = lines.pop() ?? "";
	for (const line of lines) {
		if (!line.trim()) continue;
		const msg = JSON.parse(line);
		process.stdout.write(JSON.stringify({
			id: msg.id,
			type: "response",
			command: "initialize",
			success: true,
			data: { protocolVersion: 2, capabilities: [], hookOnFailureSupported: true, sessionId: "test", commands: [], activeTools: [] },
		}) + "\\n");
		setTimeout(() => process.exit(${code}), 50);
	}
});
process.stdin.resume();
`;
}

afterEach(() => {
	for (const dir of tempDirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

describe("RpcClient child process failures", () => {
	test("rejects an in-flight request when the child process exits", async () => {
		const client = new RpcClient({
			cliPath: writeChildScript(`
let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
	buf += chunk;
	const lines = buf.split("\\n");
	buf = lines.pop() ?? "";
	for (const line of lines) {
		if (!line.trim()) continue;
		const msg = JSON.parse(line);
		if (msg.type === "initialize") {
			process.stdout.write(JSON.stringify({
				id: msg.id,
				type: "response",
				command: "initialize",
				success: true,
				data: {
					protocolVersion: 2,
					capabilities: [],
					hookOnFailureSupported: true,
					sessionId: "test",
					commands: [],
					activeTools: [],
				},
			}) + "\\n");
		} else {
			process.exit(43);
		}
	}
});
process.stdin.resume();
`),
		});

		await client.start();

		await expect(client.getCommands()).rejects.toThrow(/Agent process exited \(code=43 signal=null\)/);
	});

	test("waitForIdle rejects with the exit error as soon as the child exits", async () => {
		const client = new RpcClient({ cliPath: writeChildScript(initializeThenExitScript(43)) });
		await client.start();

		const startedAt = Date.now();
		await expect(client.waitForIdle(120_000)).rejects.toThrow(/Agent process exited \(code=43 signal=null\)/);
		expect(Date.now() - startedAt).toBeLessThan(10_000);
	});

	test("waitForIdle rejects at once when the child has already exited", async () => {
		const client = new RpcClient({ cliPath: writeChildScript(initializeThenExitScript(44)) });
		await client.start();
		await expect(client.waitForIdle(120_000)).rejects.toThrow(/code=44/);

		await expect(client.waitForIdle(120_000)).rejects.toThrow(/code=44/);
	});
});
