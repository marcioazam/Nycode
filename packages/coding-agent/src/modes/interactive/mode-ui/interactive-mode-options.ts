import type { ImageContent } from "@nycode/ai/compat";
import type { Terminal } from "@nycode/tui";
import type { AgentSessionRuntimeDiagnostic } from "../../../core/agent-session/agent-session-services.ts";
import type { TuiMode } from "../../../core/settings/settings-manager.ts";

/**
 * Options for InteractiveMode initialization.
 */
export interface InteractiveModeOptions {
	/** Providers that were migrated to auth.json (shows warning) */
	migratedProviders?: string[] | undefined;
	/** Diagnostics collected before the interactive TUI was initialized. */
	startupDiagnostics?: AgentSessionRuntimeDiagnostic[] | undefined;
	/** Warning message if session model couldn't be restored */
	modelFallbackMessage?: string | undefined;
	/** Cwd to trust after reload if it gained a .nycode directory during this implicitly trusted session. */
	autoTrustOnReloadCwd?: string | undefined;
	/** Initial message to send on startup (can include @file content) */
	initialMessage?: string | undefined;
	/** Images to attach to the initial message */
	initialImages?: ImageContent[] | undefined;
	/** Additional messages to send after the initial message */
	initialMessages?: string[] | undefined;
	/** Force verbose startup (overrides quietStartup setting) */
	verbose?: boolean | undefined;
	/** TUI layout mode. */
	tuiMode?: TuiMode | undefined;
	/** Initial interactive theme setting for this invocation. */
	initialThemeSetting?: string | undefined;
	/** Terminal implementation. Defaults to the current process terminal. */
	terminal?: Terminal | undefined;
	/**
	 * Token the terminal set in `OSC7577_TOKEN`, taken out of the environment before any child process starts.
	 * When set, nycode tells the terminal how to resume the session after the terminal restarts.
	 */
	programResumeToken?: string | undefined;
	/** Restriction and resource flags as typed (`Args.resumeFlags`), repeated in the OSC 7577 resume command. */
	programResumeFlags?: readonly string[] | undefined;
}
