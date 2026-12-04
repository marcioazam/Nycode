/**
 * Print mode (single-shot): Send prompts, output result, exit.
 *
 * Used for:
 * - `nycode -p "prompt"` - text output
 * - `nycode --mode json "prompt"` - JSON event stream
 */

import type { AssistantMessage, ImageContent } from "@nycode/ai";
import type { AgentSessionRuntime } from "../core/agent-session-runtime.ts";
import { flushRawStdout, waitForRawStdoutBackpressure, writeRawStdout } from "../core/output-guard.ts";
import { killTrackedDetachedChildren } from "../utils/shell.ts";
import { writeDiagnosticsToStderr } from "./diagnostics-stderr.ts";
import { toJsonEvent } from "./json-event.ts";
import {
	buildOutputSchemaPromptSuffix,
	buildOutputSchemaRepairPrompt,
	type CompiledOutputSchema,
	loadOutputSchema,
	validateOutputAgainstSchema,
} from "./output-schema.ts";

/**
 * Options for print mode.
 */
export interface PrintModeOptions {
	/** Output mode: "text" for final response only, "json" for all events */
	mode: "text" | "json";
	/** Array of additional prompts to send after initialMessage */
	messages?: string[];
	/** First message to send (may contain @file content) */
	initialMessage?: string;
	/** Images to attach to the initial message */
	initialImages?: ImageContent[];
	/** Optional JSON Schema (file path or inline JSON) for deterministic final-output validation. */
	outputSchema?: string;
	/** Print a one-line token/cost summary to stderr in text mode (--stats). */
	stats?: boolean;
}

/**
 * Run in print (single-shot) mode.
 * Sends prompts to the agent and outputs the result.
 */
export async function runPrintMode(runtimeHost: AgentSessionRuntime, options: PrintModeOptions): Promise<number> {
	const { mode, messages = [], initialMessage, initialImages, outputSchema } = options;
	let compiledSchema: CompiledOutputSchema | undefined;
	if (outputSchema !== undefined) {
		try {
			compiledSchema = loadOutputSchema(outputSchema);
		} catch (error: unknown) {
			console.error(error instanceof Error ? error.message : String(error));
			return 1;
		}
	}
	let exitCode = 0;
	let session = runtimeHost.session;
	let unsubscribe: (() => void) | undefined;
	let unsubscribeBackpressure: (() => void) | undefined;
	let disposing: Promise<void> | undefined;
	// SIGTERM/SIGHUP received so far. Only a repeated signal forces exit during disposal.
	let signalCount = 0;
	const signalCleanupHandlers: Array<() => void> = [];

	// Callers share one disposal, so a signal during the final disposal waits for it to finish.
	const disposeRuntime = (): Promise<void> => {
		disposing ??= (async () => {
			unsubscribe?.();
			unsubscribeBackpressure?.();
			await runtimeHost.dispose();
		})();
		return disposing;
	};

	const registerSignalHandlers = (): void => {
		const signals: NodeJS.Signals[] = ["SIGTERM", "SIGHUP"];

		for (const signal of signals) {
			const exitCode = signal === "SIGHUP" ? 129 : 143;
			const handler = () => {
				signalCount++;
				killTrackedDetachedChildren();
				if (signalCount > 1) process.exit(exitCode);
				void disposeRuntime().finally(() => {
					process.exit(exitCode);
				});
			};
			process.on(signal, handler);
			signalCleanupHandlers.push(() => process.off(signal, handler));
		}
	};

	registerSignalHandlers();

	runtimeHost.setRebindSession(async () => {
		await rebindSession();
		writeDiagnosticsToStderr(runtimeHost.takeUnreportedDiagnostics());
	});

	const rebindSession = async (): Promise<void> => {
		session = runtimeHost.session;
		// Subscribe before binding so events emitted by session_start handlers (e.g. appended entries) reach the JSON output.
		unsubscribe?.();
		unsubscribeBackpressure?.();
		unsubscribe = session.subscribe((event) => {
			if (mode === "json") {
				writeRawStdout(`${JSON.stringify(toJsonEvent(event))}\n`);
			}
		});
		unsubscribeBackpressure =
			mode === "json"
				? session.agent.subscribe(async () => {
						await waitForRawStdoutBackpressure();
					})
				: undefined;
		await session.bindExtensions({
			mode: mode === "json" ? "json" : "print",
			commandContextActions: {
				waitForIdle: () => session.waitForIdle(),
				newSession: async (newSessionOptions) => runtimeHost.newSession(newSessionOptions),
				fork: async (entryId, forkOptions) => {
					const result = await runtimeHost.fork(entryId, forkOptions);
					return { cancelled: result.cancelled };
				},
				navigateTree: async (targetId, navigateOptions) => {
					const result = await session.navigateTree(targetId, {
						summarize: navigateOptions?.summarize,
						customInstructions: navigateOptions?.customInstructions,
						replaceInstructions: navigateOptions?.replaceInstructions,
						label: navigateOptions?.label,
					});
					return { cancelled: result.cancelled };
				},
				switchSession: async (sessionPath, switchOptions) => {
					return runtimeHost.switchSession(sessionPath, switchOptions);
				},
				reload: async () => {
					await session.reload();
				},
			},
			onError: (err) => {
				console.error(`Extension error (${err.extensionPath}): ${err.error}`);
			},
		});
	};

	try {
		if (mode === "json") {
			const header = session.sessionManager.getHeader();
			if (header) {
				writeRawStdout(`${JSON.stringify(header)}\n`);
			}
		}

		await rebindSession();

		const schemaSuffix = compiledSchema ? buildOutputSchemaPromptSuffix(compiledSchema) : "";
		if (initialMessage) {
			const msg = messages.length === 0 && schemaSuffix ? `${initialMessage}${schemaSuffix}` : initialMessage;
			await session.prompt(msg, { images: initialImages });
		}

		for (let i = 0; i < messages.length; i++) {
			const isLast = i === messages.length - 1;
			const msg = isLast && schemaSuffix ? `${messages[i]}${schemaSuffix}` : messages[i];
			await session.prompt(msg);
		}

		const extractLastAssistant = (): { msg?: AssistantMessage; text: string } => {
			const lastMessage = session.state.messages[session.state.messages.length - 1];
			if (lastMessage?.role !== "assistant") return { text: "" };
			const assistantMsg = lastMessage as AssistantMessage;
			const text = assistantMsg.content
				.filter((c): c is { type: "text"; text: string } => c.type === "text")
				.map((c) => c.text)
				.join("");
			return { msg: assistantMsg, text };
		};

		const reportBudgetExceeded = (b: { kind: "turns" | "cost"; limit: number; actual: number }) => {
			const actualFmt = b.kind === "cost" ? `$${b.actual.toFixed(4)}` : String(b.actual);
			const limitFmt = b.kind === "cost" ? `$${b.limit.toFixed(4)}` : String(b.limit);
			console.error(`Budget exceeded (${b.kind}): ${actualFmt} reached limit ${limitFmt}.`);
			exitCode = 1;
		};

		if (session.budgetExceeded) {
			reportBudgetExceeded(session.budgetExceeded);
		} else if (compiledSchema) {
			let last = extractLastAssistant();
			if (last.msg && last.msg.stopReason !== "error" && last.msg.stopReason !== "aborted") {
				let checked = validateOutputAgainstSchema(last.text, compiledSchema);
				// Allow at most 1 bounded repair turn when output fails schema validation.
				if (!checked.ok) {
					await session.prompt(buildOutputSchemaRepairPrompt(checked.errors, compiledSchema));
					if (session.budgetExceeded) {
						reportBudgetExceeded(session.budgetExceeded);
					} else {
						last = extractLastAssistant();
						if (last.msg && last.msg.stopReason !== "error" && last.msg.stopReason !== "aborted") {
							checked = validateOutputAgainstSchema(last.text, compiledSchema);
						}
					}
				}
				if (session.budgetExceeded) {
					// Already reported and marked exitCode = 1 above.
				} else if (!last.msg || last.msg.stopReason === "error" || last.msg.stopReason === "aborted") {
					console.error(last.msg?.errorMessage || `Request ${last.msg?.stopReason ?? "failed"}`);
					exitCode = 1;
				} else if (!checked.ok) {
					console.error(
						`Output failed --output-schema validation:\n${checked.errors.map((e) => `  - ${e}`).join("\n")}`,
					);
					exitCode = 1;
				} else if (mode === "text") {
					writeRawStdout(`${checked.canonicalJson}\n`);
				}
			} else if (last.msg) {
				console.error(last.msg.errorMessage || `Request ${last.msg.stopReason}`);
				exitCode = 1;
			} else {
				console.error("Output failed --output-schema validation: no assistant response produced");
				exitCode = 1;
			}
		} else if (mode === "text") {
			const state = session.state;
			const lastMessage = state.messages[state.messages.length - 1];

			if (lastMessage?.role === "assistant") {
				const assistantMsg = lastMessage as AssistantMessage;
				if (assistantMsg.stopReason === "error" || assistantMsg.stopReason === "aborted") {
					console.error(assistantMsg.errorMessage || `Request ${assistantMsg.stopReason}`);
					exitCode = 1;
				} else {
					for (const content of assistantMsg.content) {
						if (content.type === "text") {
							writeRawStdout(`${content.text}\n`);
						}
					}
					if (assistantMsg.stopReason === "length") {
						console.error("Response was truncated: the model reached its output token limit.");
						exitCode = 1;
					}
				}
			}
		}

		if (session.maxCostUsd !== undefined) {
			const finalStats = session.getSessionStats();
			if (finalStats.assistantMessages > 0 && finalStats.cost === 0 && !session.budgetExceeded) {
				console.error(
					"Warning: --max-cost-usd is active, but the provider reported $0.00 cost for this run; cost limit could not be enforced.",
				);
			}
		}

		if (mode === "json") {
			writeRawStdout(`${JSON.stringify({ type: "session_stats", stats: session.getSessionStats(), exitCode })}\n`);
		} else if (mode === "text" && options.stats) {
			const s = session.getSessionStats();
			console.error(
				`[stats] cost=$${s.cost.toFixed(4)} tokens=${s.tokens.total} (in=${s.tokens.input} out=${s.tokens.output} cache_read=${s.tokens.cacheRead} cache_write=${s.tokens.cacheWrite}) turns=${s.assistantMessages} tools=${s.toolCalls}`,
			);
		}

		return exitCode;
	} catch (error: unknown) {
		console.error(error instanceof Error ? error.message : String(error));
		return 1;
	} finally {
		// Keep the signal handlers until disposal is done: without one, a signal would kill the
		// process mid-dispose (for example during a pending MCP token refresh).
		await disposeRuntime();
		for (const cleanup of signalCleanupHandlers) {
			cleanup();
		}
		await flushRawStdout();
	}
}
