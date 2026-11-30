/**
 * Print mode (single-shot): Send prompts, output result, exit.
 *
 * Used for:
 * - `nycode -p "prompt"` - text output
 * - `nycode --mode json "prompt"` - JSON event stream
 */

import { closeSync, constants, ftruncateSync, openSync, writeSync } from "node:fs";
import type { AssistantMessage, ImageContent } from "@nycode/ai";
import type { AgentSessionRuntime } from "../core/agent-session-runtime.ts";
import { flushRawStdout, waitForRawStdoutBackpressure, writeRawStdout } from "../core/output-guard.ts";
import { createProcessShutdown } from "../core/process-shutdown.ts";
import { killTrackedDetachedChildren } from "../utils/shell.ts";
import { writeDiagnosticsToStderr } from "./diagnostics-stderr.ts";
import { toJsonEvent } from "./json-event.ts";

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
	/** `--output-last-message <file>`: write the final answer's text here; opened before the first turn. */
	outputLastMessage?: string;
}

/** Open `path` for the final answer before any turn runs, refusing a symlink (`O_NOFOLLOW`) so it cannot be redirected. */
function openLastMessageFile(path: string): number {
	return openSync(path, constants.O_WRONLY | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0), 0o644);
}

/**
 * Run in print (single-shot) mode.
 * Sends prompts to the agent and outputs the result.
 */
export async function runPrintMode(runtimeHost: AgentSessionRuntime, options: PrintModeOptions): Promise<number> {
	const { mode, messages = [], initialMessage, initialImages, outputLastMessage } = options;
	let exitCode = 0;
	let lastMessageFd: number | undefined;
	let session = runtimeHost.session;
	let unsubscribe: (() => void) | undefined;
	let unsubscribeBackpressure: (() => void) | undefined;
	const signalCleanupHandlers: Array<() => void> = [];

	// Callers share one bounded disposal; a repeated signal forces immediate exit.
	const shutdownController = createProcessShutdown(
		async () => {
			unsubscribe?.();
			unsubscribeBackpressure?.();
			await runtimeHost.dispose();
		},
		{
			complete: () => {},
			forceExit: (code) => {
				killTrackedDetachedChildren();
				process.exit(code);
			},
			exitOnInterruptDuringShutdown: true,
		},
	);

	const registerSignalHandlers = (): void => {
		const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM", "SIGHUP"];
		const signalExitCodes: Record<string, number> = { SIGINT: 130, SIGHUP: 129, SIGTERM: 143 };

		for (const signal of signals) {
			const signalExitCode = signalExitCodes[signal] ?? 1;
			const handler = () => {
				killTrackedDetachedChildren();
				shutdownController.interrupt(signalExitCode);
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
		if (outputLastMessage !== undefined) {
			lastMessageFd = openLastMessageFile(outputLastMessage);
		}
		if (mode === "json") {
			const header = session.sessionManager.getHeader();
			if (header) {
				writeRawStdout(`${JSON.stringify(header)}\n`);
			}
		}

		await rebindSession();

		if (initialMessage) {
			await session.prompt(initialMessage, { images: initialImages });
		}

		for (const message of messages) {
			await session.prompt(message);
		}

		// Both modes report a failed final turn through the exit code; only text mode prints the answer.
		const lastMessage = session.state.messages[session.state.messages.length - 1];
		if (lastMessage?.role === "assistant") {
			const assistantMsg = lastMessage as AssistantMessage;
			if (assistantMsg.stopReason === "error" || assistantMsg.stopReason === "aborted") {
				console.error(assistantMsg.errorMessage || `Request ${assistantMsg.stopReason}`);
				exitCode = 1;
			} else {
				const text = assistantMsg.content
					.filter((content) => content.type === "text")
					.map((content) => `${content.text}\n`)
					.join("");
				if (mode === "text") writeRawStdout(text);
				if (lastMessageFd !== undefined) {
					ftruncateSync(lastMessageFd, 0);
					writeSync(lastMessageFd, text, 0);
				}
				if (assistantMsg.stopReason === "length") {
					console.error("Response was truncated: the model reached its output token limit.");
					exitCode = 1;
				}
			}
		}

		return exitCode;
	} catch (error: unknown) {
		console.error(error instanceof Error ? error.message : String(error));
		exitCode = 1;
		return exitCode;
	} finally {
		// The answer is already written: flush it first, so a dispose that hits the grace timeout and
		// force-exits cannot truncate it.
		await flushRawStdout();
		if (lastMessageFd !== undefined) closeSync(lastMessageFd);
		// Keep the signal handlers until disposal is done: without one, a signal would kill the
		// process mid-dispose (for example during a pending MCP token refresh).
		await shutdownController.shutdown(exitCode);
		for (const cleanup of signalCleanupHandlers) {
			cleanup();
		}
		await flushRawStdout();
	}
}
