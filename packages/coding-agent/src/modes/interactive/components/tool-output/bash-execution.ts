/**
 * Component for displaying bash command execution with streaming output.
 */

import { Container, Loader, Spacer, Text, type TUI } from "@nycode/tui";
import { bashTruncationNote } from "../../../../core/session/messages.ts";
import {
	DEFAULT_MAX_BYTES,
	DEFAULT_MAX_LINES,
	type TruncationResult,
	truncateTail,
} from "../../../../core/tools/truncate.ts";
import { stripAnsi } from "../../../../text/ansi.ts";
import { sanitizeBinaryOutput } from "../../../../text/sanitize-invisible.ts";
import { sanitizeDisplayLines } from "../../mode-ui/display-text/sanitize-display-text.ts";
import { theme } from "../../theme/instance/theme-instance.ts";
import { DynamicBorder } from "../widgets/dynamic-border.ts";
import { keyHint, keyText } from "../widgets/keybinding-hints.ts";
import { truncateToVisualLines } from "./visual-truncate.ts";

// Preview line limit when not expanded (matches tool execution behavior)
const PREVIEW_LINES = 20;

// Only the last DEFAULT_MAX_LINES lines / DEFAULT_MAX_BYTES are ever shown, so the buffer keeps a bounded tail
// (one extra line for a trailing newline, twice the byte limit in UTF-16 units, which never exceed bytes). The bash
// executor keeps the full output in a file.
const MAX_KEPT_LINES = DEFAULT_MAX_LINES + 1;
const MAX_KEPT_CHARS = DEFAULT_MAX_BYTES * 2;

export class BashExecutionComponent extends Container {
	private command: string;
	private outputLines: string[] = [];
	/** Characters held in `outputLines`, newlines included. */
	private keptChars = 0;
	/** True once lines or characters were dropped from the head of the output. */
	private headDropped = false;
	private status: "running" | "complete" | "cancelled" | "error" = "running";
	private exitCode: number | undefined = undefined;
	private loader: Loader;
	private truncationResult: TruncationResult | undefined;
	private fullOutputPath: string | undefined;
	private fullOutputError?: string | undefined;
	private expanded = false;
	private contentContainer: Container;
	/** `dim` marks `!!` commands, whose output is excluded from the model context. */
	private readonly colorKey: "dim" | "bashMode";
	private outputPad: number;

	constructor(command: string, ui: TUI, excludeFromContext = false, outputPad = 1) {
		super();
		this.command = command;
		this.colorKey = excludeFromContext ? "dim" : "bashMode";
		this.outputPad = outputPad;
		const borderColor = (str: string) => theme.fg(this.colorKey, str);

		// Add spacer
		this.addChild(new Spacer(1));

		// Top border
		this.addChild(new DynamicBorder(borderColor));

		// Content container (holds dynamic content between borders)
		this.contentContainer = new Container();
		this.addChild(this.contentContainer);

		this.loader = new Loader(
			ui,
			(spinner) => theme.fg(this.colorKey, spinner),
			(text) => theme.fg("muted", text),
			`Running... (${keyText("app.interrupt")} to cancel)`, // Plain text for loader
		);

		// Bottom border
		this.addChild(new DynamicBorder(borderColor));

		this.updateDisplay();
	}

	/**
	 * Set whether the output is expanded (shows full output) or collapsed (preview only).
	 */
	setExpanded(expanded: boolean): void {
		this.expanded = expanded;
		this.updateDisplay();
	}

	setOutputPad(outputPad: number): void {
		this.outputPad = outputPad;
		this.updateDisplay();
	}

	override invalidate(): void {
		super.invalidate();
		this.updateDisplay();
	}

	appendOutput(chunk: string): void {
		// Strip ANSI codes and other control characters, and normalize line endings. The bash executor sanitizes its
		// chunks the same way, but output an extension returns or a session restores reaches this point unsanitized.
		const clean = sanitizeBinaryOutput(stripAnsi(chunk)).replace(/\r\n/g, "\n").replace(/\r/g, "\n");

		// Append to output lines
		const newLines = clean.split("\n");
		const firstLine = newLines[0];
		if (this.outputLines.length > 0 && firstLine !== undefined) {
			// Append first chunk to last line (incomplete line continuation)
			const lastIndex = this.outputLines.length - 1;
			const lastLine = this.outputLines[lastIndex];
			if (lastLine !== undefined) {
				this.outputLines[lastIndex] = lastLine + firstLine;
			}
			this.outputLines.push(...newLines.slice(1));
		} else {
			this.outputLines.push(...newLines);
		}

		this.keptChars += clean.length;
		this.trimToTail();
		this.updateDisplay();
	}

	/** Drops the head of the buffer past the kept limits, in one splice, and remembers that it did. */
	private trimToTail(): void {
		let drop = Math.max(0, this.outputLines.length - MAX_KEPT_LINES);
		let dropped = this.outputLines.slice(0, drop).reduce((sum, line) => sum + line.length + 1, 0);
		while (this.keptChars - dropped > MAX_KEPT_CHARS && drop < this.outputLines.length - 1) {
			dropped += (this.outputLines[drop]?.length ?? 0) + 1;
			drop++;
		}
		if (drop > 0) {
			this.outputLines.splice(0, drop);
			this.keptChars -= dropped;
			this.headDropped = true;
		}
		const last = this.outputLines.length - 1;
		const lastLine = this.outputLines[last];
		if (lastLine !== undefined && lastLine.length > MAX_KEPT_CHARS) {
			this.outputLines[last] = lastLine.slice(-MAX_KEPT_CHARS);
			this.keptChars -= lastLine.length - MAX_KEPT_CHARS;
			this.headDropped = true;
		}
	}

	setComplete(
		exitCode: number | undefined,
		cancelled: boolean,
		truncationResult?: TruncationResult,
		fullOutputPath?: string,
		fullOutputError?: string,
	): void {
		this.exitCode = exitCode;
		this.status = cancelled ? "cancelled" : exitCode !== 0 && exitCode !== undefined ? "error" : "complete";
		this.truncationResult = truncationResult;
		this.fullOutputPath = fullOutputPath;
		this.fullOutputError = fullOutputError;

		// Stop loader
		this.loader.stop();

		this.updateDisplay();
	}

	private updateDisplay(): void {
		// Apply truncation for LLM context limits (same limits as bash tool)
		const fullOutput = this.outputLines.join("\n");
		const contextTruncation = truncateTail(fullOutput, {
			maxLines: DEFAULT_MAX_LINES,
			maxBytes: DEFAULT_MAX_BYTES,
		});

		// Get the lines to potentially display (after context truncation)
		const availableLines = contextTruncation.content ? contextTruncation.content.split("\n") : [];

		// Apply preview truncation based on expanded state
		const previewLogicalLines = availableLines.slice(-PREVIEW_LINES);
		const hiddenLineCount = availableLines.length - previewLogicalLines.length;

		// Rebuild content container
		this.contentContainer.clear();

		// Command header
		const header = new Text(
			theme.fg(this.colorKey, theme.bold(`$ ${sanitizeDisplayLines(this.command)}`)),
			this.outputPad,
			0,
		);
		this.contentContainer.addChild(header);

		// Output
		if (availableLines.length > 0) {
			if (this.expanded) {
				// Show all lines
				const displayText = availableLines.map((line) => theme.fg("muted", line)).join("\n");
				this.contentContainer.addChild(new Text(`\n${displayText}`, this.outputPad, 0));
			} else {
				// Use shared visual truncation utility with width-aware caching
				const styledOutput = previewLogicalLines.map((line) => theme.fg("muted", line)).join("\n");
				const styledInput = `\n${styledOutput}`;
				let cachedWidth: number | undefined;
				let cachedLines: readonly string[] | undefined;
				this.contentContainer.addChild({
					render: (width: number) => {
						if (cachedLines === undefined || cachedWidth !== width) {
							const result = truncateToVisualLines(styledInput, PREVIEW_LINES, width, this.outputPad);
							cachedLines = result.visualLines;
							cachedWidth = width;
						}
						return cachedLines ?? [];
					},
					invalidate: () => {
						cachedWidth = undefined;
						cachedLines = undefined;
					},
				});
			}
		}

		// Loader or status
		if (this.status === "running") {
			this.contentContainer.addChild(this.loader);
		} else {
			const statusParts: string[] = [];

			// Show how many lines are hidden (collapsed preview)
			if (hiddenLineCount > 0) {
				if (this.expanded) {
					statusParts.push(
						`${theme.fg("muted", "(")}${keyHint("app.tools.expand", "to collapse")}${theme.fg("muted", ")")}`,
					);
				} else {
					statusParts.push(
						`${theme.fg("muted", `... ${hiddenLineCount} more lines (`)}${keyHint("app.tools.expand", "to expand")}${theme.fg("muted", ")")}`,
					);
				}
			}

			if (this.status === "cancelled") {
				statusParts.push(theme.fg("warning", "(cancelled)"));
			} else if (this.status === "error") {
				statusParts.push(theme.fg("error", `(exit ${this.exitCode})`));
			}

			// Add truncation warning (context truncation, not preview truncation)
			const wasTruncated = this.truncationResult?.truncated || contextTruncation.truncated || this.headDropped;
			if (wasTruncated) {
				statusParts.push(
					theme.fg(
						"warning",
						bashTruncationNote({
							...(this.fullOutputPath !== undefined ? { fullOutputPath: this.fullOutputPath } : {}),
							...(this.fullOutputError !== undefined ? { fullOutputError: this.fullOutputError } : {}),
						}),
					),
				);
			}

			if (statusParts.length > 0) {
				this.contentContainer.addChild(new Text(`\n${statusParts.join("\n")}`, this.outputPad, 0));
			}
		}
	}

	/**
	 * Get the retained output (the last lines; the head is dropped past the display limits) for creating BashExecutionMessage.
	 */
	getOutput(): string {
		return this.outputLines.join("\n");
	}

	/**
	 * Get the command that was executed.
	 */
	getCommand(): string {
		return this.command;
	}
}
