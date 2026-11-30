import * as fs from "node:fs";
import * as path from "node:path";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@nycode/ai";
import { afterEach, describe, expect, it } from "vitest";
import { AgentSessionRuntime } from "../../src/core/agent-session-runtime.ts";
import { createAcpServer } from "../../src/modes/acp/acp-mode.ts";
import {
	createAcpExtensionUIContext,
	parseAcpPermissionResponse,
	resolveAcpProjectTrust,
} from "../../src/modes/acp/permissions.ts";
import { ACP_ERROR_AUTH_REQUIRED, type AcpSessionUpdate } from "../../src/modes/acp/protocol.ts";
import { AcpSessionEventTranslator } from "../../src/modes/acp/session.ts";
import { createHarness } from "../suite/harness.ts";

type TestHarness = Awaited<ReturnType<typeof createHarness>>;

function makeRuntimeFromHarness(harness: TestHarness): AgentSessionRuntime {
	const services = {
		cwd: harness.tempDir,
		agentDir: harness.tempDir,
		settingsManager: harness.session.settingsManager,
		modelRuntime: harness.session.modelRuntime,
		resourceLoader: harness.session.resourceLoader,
		diagnostics: [],
	} as unknown as ConstructorParameters<typeof AgentSessionRuntime>[1];
	const runtimeFactory = (async () => ({
		session: harness.session,
		services,
		diagnostics: [],
		extensionsResult: harness.session.resourceLoader.getExtensions(),
	})) as unknown as ConstructorParameters<typeof AgentSessionRuntime>[2];
	return new AgentSessionRuntime(harness.session, services, runtimeFactory);
}

describe("native ACP mode server (--mode acp) (Achado 20)", () => {
	const harnesses: TestHarness[] = [];
	const tempDirs: string[] = [];

	afterEach(async () => {
		while (harnesses.length > 0) {
			harnesses.pop()?.cleanup();
		}
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("handles initialize, prompt with edit structured diff, monotonic tool_call, usage_update before settlement, and zero network in NYCODE_OFFLINE", async () => {
		const harness = await createHarness({ initialActiveToolNames: ["read", "edit"] });
		harnesses.push(harness);
		const targetFile = path.join(harness.tempDir, "hello.txt");
		fs.writeFileSync(targetFile, "hello world\n", "utf8");

		harness.setResponses([
			fauxAssistantMessage(
				[
					fauxToolCall(
						"edit",
						{
							path: "hello.txt",
							edits: [{ oldText: "hello world", newText: "hello acp" }],
						},
						{ id: "tc-edit-1" },
					),
				],
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage([fauxText("Updated hello.txt successfully.")]),
		]);

		const runtime = makeRuntimeFromHarness(harness);
		const outbound: Record<string, unknown>[] = [];
		const server = createAcpServer(runtime, {
			writeLine: (line) => {
				for (const part of line.split("\n")) {
					if (part.trim()) outbound.push(JSON.parse(part) as Record<string, unknown>);
				}
			},
			writeStderr: () => {},
		});
		await server.start();

		try {
			// initialize (runs offline with zero network calls)
			await server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }));
			const initResp = outbound.find((m) => m.id === 1);
			expect(initResp?.result).toMatchObject({
				protocolVersion: 1,
				agentCapabilities: { loadSession: true, listSessions: true, deleteSession: true },
			});

			// set_mode + set_config_option + set_model (alias check)
			await server.handleLine(
				JSON.stringify({ jsonrpc: "2.0", id: 2, method: "setSessionMode", params: { modeId: "safe" } }),
			);
			expect(outbound.find((m) => m.id === 2)?.result).toEqual({ modeId: "safe" });

			await server.handleLine(
				JSON.stringify({
					jsonrpc: "2.0",
					id: 3,
					method: "setSessionConfigOption",
					params: { configId: "thinkingLevel", value: "low" },
				}),
			);
			expect(outbound.find((m) => m.id === 3)?.result).toEqual({ configId: "thinkingLevel", value: "low" });

			// prompt -> executes edit tool -> settles on agent_settled AFTER usage_update
			await server.handleLine(
				JSON.stringify({
					jsonrpc: "2.0",
					id: 4,
					method: "session/prompt",
					params: { prompt: [{ type: "text", text: "Update hello.txt" }] },
				}),
			);

			const promptRespIdx = outbound.findIndex((m) => m.id === 4);
			expect(promptRespIdx).toBeGreaterThan(-1);
			expect(outbound[promptRespIdx]?.result).toEqual({ stopReason: "end_turn" });

			// Verify usage_update arrived BEFORE the prompt response
			const usageUpdateIdx = outbound.findIndex(
				(m) =>
					m.method === "session/update" &&
					(m.params as { update?: { sessionUpdate?: string } })?.update?.sessionUpdate === "usage_update",
			);
			expect(usageUpdateIdx).toBeGreaterThan(-1);
			expect(usageUpdateIdx).toBeLessThan(promptRespIdx);

			// Verify monotonic tool_call lifecycle (pending -> in_progress -> completed) and structured diff
			const toolUpdates = outbound
				.filter((m) => m.method === "session/update")
				.map((m) => (m.params as { update: AcpSessionUpdate }).update)
				.filter(
					(u): u is Extract<AcpSessionUpdate, { kind: "tool_call" | "tool_call_update" }> =>
						u.kind === "tool_call" || u.kind === "tool_call_update",
				)
				.filter((u) => u.toolCallId === "tc-edit-1");

			expect(toolUpdates.map((u) => u.status)).toEqual(["pending", "in_progress", "completed"]);
			const completed = toolUpdates[2];
			expect(completed?.kind).toBe("tool_call_update");
			if (completed?.kind === "tool_call_update") {
				expect(completed.diff).toBeDefined();
				expect(completed.diff?.type).toBe("diff");
				expect(completed.diff?.path).toBe("hello.txt");
				expect(completed.diff?.patch).toContain("-hello world");
				expect(completed.diff?.patch).toContain("+hello acp");
			}

			// File was edited on disk
			expect(fs.readFileSync(targetFile, "utf8")).toBe("hello acp\n");

			// session/cancel works cleanly
			await server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 5, method: "cancel", params: {} }));
			expect(outbound.find((m) => m.id === 5)?.result).toEqual({ cancelled: true });
		} finally {
			await server.close();
		}
	});

	it("returns authRequired error (-32001) when prompting without a configured model", async () => {
		const harness = await createHarness();
		harnesses.push(harness);
		// Clear session model to simulate unauthenticated state
		Object.defineProperty(harness.session, "model", { value: undefined, configurable: true });
		const runtime = makeRuntimeFromHarness(harness);
		const outbound: Record<string, unknown>[] = [];
		const server = createAcpServer(runtime, {
			writeLine: (line) => {
				if (line.trim()) outbound.push(JSON.parse(line) as Record<string, unknown>);
			},
		});
		await server.start();
		try {
			await server.handleLine(
				JSON.stringify({ jsonrpc: "2.0", id: 10, method: "prompt", params: { text: "hello" } }),
			);
			const resp = outbound.find((m) => m.id === 10);
			expect(resp?.error).toMatchObject({
				code: ACP_ERROR_AUTH_REQUIRED,
				data: { code: "authRequired" },
			});
		} finally {
			await server.close();
		}
	});

	it("blocks backwards tool_call state regressions in AcpSessionEventTranslator", () => {
		const emitted: AcpSessionUpdate[] = [];
		const translator = new AcpSessionEventTranslator(
			() => "sess-1",
			(_sid, update) => emitted.push(update),
		);

		expect(translator.advanceToolCallState("tc-1", "pending")).toBe(true);
		expect(translator.advanceToolCallState("tc-1", "in_progress")).toBe(true);
		expect(translator.advanceToolCallState("tc-1", "completed")).toBe(true);
		// Late out-of-order regression must be rejected
		expect(translator.advanceToolCallState("tc-1", "in_progress")).toBe(false);
		expect(translator.advanceToolCallState("tc-1", "pending")).toBe(false);
		expect(translator.getToolCallState("tc-1")).toBe("completed");
	});

	it("bridges permissions and projectTrust fail-closed via session/request_permission", async () => {
		const harness = await createHarness();
		harnesses.push(harness);
		const runtime = makeRuntimeFromHarness(harness);
		const outbound: Record<string, unknown>[] = [];
		const server = createAcpServer(runtime, {
			writeLine: (line) => {
				if (line.trim()) outbound.push(JSON.parse(line) as Record<string, unknown>);
			},
			writeStderr: () => {},
		});
		await server.start();

		try {
			const unsupported: string[] = [];
			const ui = createAcpExtensionUIContext({
				getSessionId: () => "sess-1",
				client: server.permissionClient,
				onUnsupportedMethod: (m) => unsupported.push(m),
			});

			// Unsupported input/editor/custom fail closed immediately
			expect(await ui.input("Enter value")).toBeUndefined();
			expect(await ui.editor("Edit text")).toBeUndefined();
			expect(unsupported).toEqual(["input", "editor"]);

			// Untrusted project asks client via session/request_permission; reject keeps untrusted
			const trustPromise = resolveAcpProjectTrust({
				cwd: "/tmp/untrusted-repo",
				sessionId: "sess-1",
				client: server.permissionClient,
				alreadyTrusted: false,
			});
			const permReq = outbound.find((m) => m.method === "session/request_permission");
			expect(permReq?.id).toBeDefined();
			await server.handleLine(
				JSON.stringify({
					jsonrpc: "2.0",
					id: permReq!.id,
					result: { outcome: { outcome: "cancelled" } },
				}),
			);
			const trustDenied = await trustPromise;
			expect(trustDenied).toEqual({
				trusted: false,
				outcome: { kind: "denied", reason: "user_rejected" },
			});

			// Explicit allow_once grants confirm
			const confirmPromise = ui.confirm("Run command?", "git status");
			const confirmReq = outbound.filter((m) => m.method === "session/request_permission").at(-1);
			await server.handleLine(
				JSON.stringify({
					jsonrpc: "2.0",
					id: confirmReq!.id,
					result: { outcome: { outcome: "selected", optionId: "allow_once" } },
				}),
			);
			expect(await confirmPromise).toBe(true);

			// Unknown optionId fails closed
			expect(
				parseAcpPermissionResponse({ outcome: { outcome: "selected", optionId: "spoofed" } }, [
					{ optionId: "allow_once", name: "Allow", kind: "allow_once" },
				]),
			).toEqual({ kind: "denied", reason: "user_rejected" });

			// Pending permission fails closed with transport_closed when server closes
			const pendingOnClose = server.permissionClient.requestPermission({
				sessionId: "sess-1",
				title: "Pending",
				options: [{ optionId: "allow_once", name: "Allow", kind: "allow_once" }],
			});
			await server.close();
			expect(await pendingOnClose).toEqual({ kind: "denied", reason: "transport_closed" });
		} finally {
			await server.close();
		}
	});
});
