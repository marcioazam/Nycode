// JSONL client for `--mode rpc` over the built CLI: commands correlated by id, events read as they stream.
import { type CliProcess, spawnCli } from "./cli.ts";
import type { Sandbox } from "./sandbox.ts";

export interface Rpc {
	readonly proc: CliProcess;
	/** Sends `command` with a fresh id and resolves with its response record. */
	request(command: Record<string, unknown>, timeoutMs?: number): Promise<Record<string, unknown>>;
	/**
	 * Sends a prompt and resolves with every record from the send to `agent_settled` (or to the response when the
	 * prompt was handled without a run). Rejects when the prompt is refused.
	 */
	prompt(message: string, timeoutMs?: number, extra?: Record<string, unknown>): Promise<Record<string, unknown>[]>;
	close(): ReturnType<CliProcess["close"]>;
}

const disposition = (response: Record<string, unknown>): unknown => {
	const data = response.data;
	return typeof data === "object" && data !== null && "disposition" in data ? data.disposition : undefined;
};

export function startRpc(sandbox: Sandbox, args: string[] = [], env?: Record<string, string>): Rpc {
	const proc = spawnCli(sandbox, ["--mode", "rpc", "--session-dir", sandbox.sessions, ...args], { env });
	let next = 0;
	const request = (command: Record<string, unknown>, timeoutMs = 30_000) => {
		next++;
		const id = `e2e-${next}`;
		const from = proc.records.length;
		proc.send({ ...command, id });
		return proc.waitForRecord(
			`response to ${String(command.type)} (${id})`,
			(record) => record.type === "response" && record.id === id,
			timeoutMs,
			from,
		);
	};
	return {
		proc,
		request,
		prompt: async (message, timeoutMs = 60_000, extra = {}) => {
			const from = proc.records.length;
			const response = await request({ type: "prompt", message, ...extra }, timeoutMs);
			if (response.success !== true) throw new Error(`prompt refused: ${JSON.stringify(response)}`);
			if (disposition(response) !== "handled") {
				await proc.waitForRecord("agent_settled", (record) => record.type === "agent_settled", timeoutMs, from);
			}
			return proc.records.slice(from);
		},
		close: () => proc.close(),
	};
}
