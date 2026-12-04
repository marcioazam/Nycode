import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { montar, SINK } from "../src/extensions/diagnostico/index.ts";
import { paraOtlp } from "../src/extensions/diagnostico/observabilidade/exportar.ts";
import {
	categoriaDoSink,
	classificarErroChat,
	classificarErroTool,
	criarTrilha,
	ERROR_CATEGORY_ATTR,
} from "../src/extensions/diagnostico/observabilidade/trilha.ts";
import { PainelDiagnostico } from "../src/extensions/diagnostico/painel.ts";

const tempDirs: string[] = [];

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()!;
		rmSync(dir, { recursive: true, force: true });
	}
	delete (globalThis as Record<symbol, unknown>)[SINK];
});

interface OtlpAttr {
	key: string;
	value: { stringValue?: string; intValue?: string; boolValue?: boolean };
}
interface OtlpSpan {
	name: string;
	attributes: OtlpAttr[];
	status: { code: number; message?: string };
}

function readOtlpSpans(tracesPath: string): OtlpSpan[] {
	if (!existsSync(tracesPath)) return [];
	const spans: OtlpSpan[] = [];
	for (const line of readFileSync(tracesPath, "utf8").trim().split("\n")) {
		if (!line) continue;
		const parsed = JSON.parse(line) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: OtlpSpan[] }> }> };
		for (const rs of parsed.resourceSpans) {
			for (const ss of rs.scopeSpans) spans.push(...ss.spans);
		}
	}
	return spans;
}

function getStringAttr(span: OtlpSpan, key: string): string | undefined {
	return span.attributes.find((a) => a.key === key)?.value.stringValue;
}

function createHarness(options: { hasUI: boolean; env?: Record<string, string> }) {
	const dir = mkdtempSync(join(tmpdir(), "nycode-diag-tax-"));
	tempDirs.push(dir);
	const handlers = new Map<string, (...args: unknown[]) => unknown>();
	const nycode = {
		on(name: string, fn: (...args: unknown[]) => unknown) {
			handlers.set(name, fn);
		},
		registerCommand() {},
		registerShortcut() {},
	};
	let runtimeStream: ((...args: unknown[]) => unknown) | undefined;
	const runtime = {
		streamSimple: (...args: unknown[]) => runtimeStream?.(...args),
	};
	const ui = {
		notify() {},
		setStatus() {},
		setWidget() {},
		custom: async () => {},
		theme: { fg: (_c: string, s: string) => s, bg: (_c: string, s: string) => s, bold: (s: string) => s },
	};
	const ctx = {
		hasUI: options.hasUI,
		mode: options.hasUI ? "tui" : "print",
		ui,
		modelRegistry: { runtime },
		sessionManager: { getSessionId: () => "sess-tax-1" },
	};
	montar(nycode as never, {
		env: { NYCODE_DIAG_TOOL_LACO_BLOQUEIO: "2", ...(options.env ?? {}) },
		dir: join(dir, "diag"),
		agentDir: dir,
		crashes: join(dir, "crashes.json"),
		agora: () => Date.parse("2026-12-03T12:00:00Z"),
	});
	return {
		dir,
		diagPath: join(dir, "diag", "diag.jsonl"),
		tracesPath: join(dir, "diag", "traces.jsonl"),
		ctx,
		runtime,
		setStream(fn: (...args: unknown[]) => unknown) {
			runtimeStream = fn;
		},
		emit(name: string, event: unknown = {}, overrideCtx: unknown = ctx) {
			return handlers.get(name)?.(event, overrideCtx);
		},
	};
}

describe("SOTA-WP-09: nycode.error.category taxonomy & headless persistence", () => {
	it("classifies chat, tool, and sink errors deterministically into the closed 7-value taxonomy", () => {
		expect(classificarErroChat("HTTP 529 overloaded_error")).toBe("model");
		expect(classificarErroChat("ECONNRESET upstream timeout")).toBe("model");
		expect(classificarErroChat("429 rate_limit_error: too many requests")).toBe("budget");
		expect(classificarErroChat("prompt is too long: 210000 tokens > context_length")).toBe("budget");
		expect(classificarErroChat("insufficient_quota")).toBe("budget");

		expect(classificarErroTool("bash")).toBe("tool");
		expect(classificarErroTool("edit")).toBe("tool");
		expect(classificarErroTool("mcp__github__list_issues")).toBe("mcp");
		expect(classificarErroTool("read_mcp_resource")).toBe("mcp");
		expect(classificarErroTool("list_mcp_resources")).toBe("mcp");

		expect(categoriaDoSink({ fonte: "permissions", tipo: "block", sev: 13 })).toBe("permission");
		expect(categoriaDoSink({ fonte: "permissions", tipo: "ask_approved", sev: 9 })).toBeUndefined();
		expect(categoriaDoSink({ fonte: "budget", tipo: "budget-exceeded", sev: 17 })).toBe("budget");
		expect(categoriaDoSink({ fonte: "mcp", tipo: "tool-schema-mutated", sev: 17 })).toBe("mcp");
		expect(categoriaDoSink({ fonte: "detector", tipo: "tool-em-laco-bloqueio", sev: 13 })).toBe("loop");
		expect(categoriaDoSink({ fonte: "notify", tipo: "notify", sev: 13 })).toBeUndefined();
	});

	it("exports all 7 categories in OTLP traces.jsonl and aggregates trilha.resumo().errosPorCategoria", async () => {
		const h = createHarness({ hasUI: true });
		await h.emit("session_start", {});

		// 1. model error via wire streamSimple
		h.setStream(() => ({
			result: () => Promise.resolve({ stopReason: "error", errorMessage: "500 internal server error" }),
		}));
		await (
			h.runtime.streamSimple({ provider: "anthropic", id: "claude-sonnet" }, {}, {}) as {
				result: () => Promise<unknown>;
			}
		).result();

		// 2. budget error via wire streamSimple (429 rate limit) + compaction failure + sink budget-exceeded
		h.setStream(() => ({
			result: () => Promise.resolve({ stopReason: "error", errorMessage: "429 rate_limit_error" }),
		}));
		await (
			h.runtime.streamSimple({ provider: "anthropic", id: "claude-sonnet" }, {}, {}) as {
				result: () => Promise<unknown>;
			}
		).result();
		h.emit("session_compact_failed", { reason: "overflow", errorMessage: "context full", willRetry: false });

		const sink = (globalThis as Record<symbol, unknown>)[SINK] as (entry: unknown) => void;
		sink({ sev: 17, fonte: "budget", tipo: "budget-exceeded", msg: "Session cost budget exceeded" });

		// 3. tool error (bash) and 4. mcp error (mcp__srv__fn + schema mutation sink)
		h.emit("tool_execution_start", { toolCallId: "t1", toolName: "bash" });
		h.emit("tool_execution_end", {
			toolCallId: "t1",
			toolName: "bash",
			isError: true,
			durationMs: 12,
			result: { content: [{ type: "text", text: "exit 1" }] },
		});
		h.emit("tool_execution_start", { toolCallId: "t2", toolName: "mcp__srv__delete" });
		h.emit("tool_execution_end", {
			toolCallId: "t2",
			toolName: "mcp__srv__delete",
			isError: true,
			durationMs: 25,
			result: { content: [{ type: "text", text: "mcp failure" }] },
		});
		sink({ sev: 17, fonte: "mcp", tipo: "tool-schema-mutated", msg: "MCP tool schema changed" });

		// 5. hook error
		sink({
			sev: 17,
			fonte: "hook",
			tipo: "hook",
			msg: "PreToolUse exited 2",
			dados: { evento: "PreToolUse", comando: "guard.sh", code: 2, durMs: 15 },
		});

		// 6. permission denial
		sink({
			sev: 13,
			fonte: "permissions",
			tipo: "block",
			msg: "Bash (default)",
			detalhe: "blocked rm -rf",
		});

		// 7. loop guard block (limit = 2)
		const sameInput = { command: "false" };
		expect(h.emit("tool_call", { toolCallId: "l1", toolName: "bash", input: sameInput })).toBeUndefined();
		h.emit("tool_execution_end", { toolCallId: "l1", toolName: "bash", isError: true, result: { text: "fail" } });
		expect(h.emit("tool_call", { toolCallId: "l2", toolName: "bash", input: sameInput })).toBeUndefined();
		h.emit("tool_execution_end", { toolCallId: "l2", toolName: "bash", isError: true, result: { text: "fail" } });
		const blocked = h.emit("tool_call", { toolCallId: "l3", toolName: "bash", input: sameInput }) as {
			block?: boolean;
		};
		expect(blocked?.block).toBe(true);

		await h.emit("session_shutdown", {});

		const spans = readOtlpSpans(h.tracesPath);
		const categories = new Set(spans.map((s) => getStringAttr(s, ERROR_CATEGORY_ATTR)).filter(Boolean));
		expect(categories).toEqual(new Set(["model", "tool", "permission", "hook", "mcp", "budget", "loop"]));
	});

	it("aggregates errosPorCategoria in trilha.resumo() and renders compact breakdown in PainelDiagnostico", () => {
		const trilha = criarTrilha({ agora: () => 1000 });
		trilha.evento("ev1", { [ERROR_CATEGORY_ATTR]: "permission" }, "denied");
		trilha.evento("ev2", { [ERROR_CATEGORY_ATTR]: "model" }, "500");
		trilha.evento("ev3", { [ERROR_CATEGORY_ATTR]: "model" }, "502");
		trilha.evento("ev4", { [ERROR_CATEGORY_ATTR]: "unknown_value" }, "ignored");
		trilha.evento("ev5", { [ERROR_CATEGORY_ATTR]: "tool" }); // no error -> not counted

		const resumo = trilha.resumo();
		expect(resumo.erros).toBe(4);
		expect(resumo.errosPorCategoria).toEqual({ permission: 1, model: 2 });

		// Verify OTLP serialization carries nycode.error.category
		const otlp = paraOtlp(trilha.recentes(), { "service.name": "nycode" }) as {
			resourceSpans: Array<{ scopeSpans: Array<{ spans: OtlpSpan[] }> }>;
		};
		const exported = otlp.resourceSpans[0]!.scopeSpans[0]!.spans;
		expect(getStringAttr(exported[0]!, ERROR_CATEGORY_ATTR)).toBe("permission");

		// Verify PainelDiagnostico renders compact category summary when present
		const theme = { fg: (_c: string, s: string) => s, bg: (_c: string, s: string) => s, bold: (s: string) => s };
		const painel = new PainelDiagnostico(
			theme,
			{
				lista: () => [],
				silenciar() {},
				reativar() {},
				limpar() {},
				caminhoLog: "/tmp/diag.jsonl",
				eventos: () => trilha.recentes(),
				resumo: () => resumo,
			},
			() => {},
			() => {},
			() => 16,
			"eventos",
		);
		const rendered = painel.render(120).join("\n");
		expect(rendered).toContain("4 com erro (model:2, permission:1)");
	});

	it("persists permission, budget, and tool diagnostics to diag.jsonl in headless mode (hasUI: false)", async () => {
		const h = createHarness({ hasUI: false });
		await h.emit("session_start", {});

		const sink = (globalThis as Record<symbol, unknown>)[SINK] as (entry: unknown) => void;
		expect(typeof sink).toBe("function");

		sink({
			sev: 13,
			fonte: "permissions",
			tipo: "block",
			msg: "Bash (default)",
			detalhe: "blocked in headless mode",
		});
		sink({
			sev: 17,
			fonte: "budget",
			tipo: "budget-exceeded",
			msg: "max-cost-usd exceeded",
		});
		h.emit("tool_execution_start", { toolCallId: "h1", toolName: "bash" });
		h.emit("tool_execution_end", {
			toolCallId: "h1",
			toolName: "bash",
			isError: true,
			result: { content: [{ type: "text", text: "command failed" }] },
		});

		await h.emit("session_shutdown", {});

		expect(existsSync(h.diagPath)).toBe(true);
		const rows = readFileSync(h.diagPath, "utf8")
			.trim()
			.split("\n")
			.map((l) => JSON.parse(l) as { source: string; "error.type": string; trace_id?: string; span_id?: string });
		expect(rows.map((r) => [r.source, r["error.type"]])).toEqual([
			["permissions", "block"],
			["budget", "budget-exceeded"],
			["tool", "bash"],
		]);
		expect(rows.every((r) => Boolean(r.trace_id) && Boolean(r.span_id))).toBe(true);

		const spans = readOtlpSpans(h.tracesPath);
		const cats = spans.map((s) => getStringAttr(s, ERROR_CATEGORY_ATTR)).filter(Boolean);
		expect(cats).toEqual(["permission", "budget", "tool"]);
	});
});
