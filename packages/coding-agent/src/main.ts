/**
 * Main entry point for the coding agent CLI.
 *
 * This file handles CLI argument parsing and translates them into
 * createAgentSession() options. The SDK does the heavy lifting.
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, unlinkSync } from "node:fs";
import * as os from "node:os";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline";
import { type ImageContent, modelsAreEqual } from "@nycode/ai";
import { setCapabilityOverrides, takeProgramResumeToken } from "@nycode/tui";
import chalk from "chalk";
import { applyAgentDirArg } from "./cli/agent-dir-arg.ts";
import {
	type Args,
	isSafeWorktreeNameArg,
	isValidThinkingLevel,
	loadOutputSchema,
	type Mode,
	normalizeSessionName,
	parseArgs,
	reconcileExtensionFlags,
} from "./cli/args/args.ts";
import { isBareMode } from "./cli/args/bare-mode.ts";
import { printHelp } from "./cli/args/help.ts";
import {
	type AuthCheckResult,
	checkProviderAuth,
	createAuthCheckModelRuntime,
	getProviderCredential,
} from "./cli/auth/auth-check.ts";
import {
	type AuthCommand,
	AuthCommandError,
	getAuthCommandName,
	getAuthCommandUsage,
	isAuthCommandHelp,
	parseAuthCommand,
	printAuthCommandHelp,
	validateAuthCommandArgs,
} from "./cli/auth/auth-command.ts";
import { runAuthLogin } from "./cli/auth/auth-login.ts";
import { runAuthLogout } from "./cli/auth/auth-logout.ts";
import { createProcessLoginTerminal } from "./cli/auth/auth-terminal.ts";
import { resolveCredentialForPrint } from "./cli/auth/credential-print.ts";
import { processFileArguments } from "./cli/file-processor.ts";
import { handleGovernanceCommand } from "./cli/governance-commands.ts";
import { buildInitialMessage, decodeStdinBytes } from "./cli/initial-message.ts";
import { listModels } from "./cli/list-models.ts";
import { createProjectTrustContext } from "./cli/startup-tui/project-trust.ts";
import { selectSession } from "./cli/startup-tui/session-picker.ts";
import { shouldRunFirstTimeSetup, showFirstTimeSetup, showStartupSelector } from "./cli/startup-tui/startup-ui.ts";
import { APP_NAME, ENV_SESSION_DIR, expandTildePath, getAgentDir, getPackageDir, VERSION } from "./config.ts";
import {
	type CreateAgentSessionRuntimeFactory,
	createAgentSessionRuntime,
} from "./core/agent-session/agent-session-runtime.ts";
import {
	type AgentSessionRuntimeDiagnostic,
	type CreateAgentSessionServicesOptions,
	createAgentSessionFromServices,
	createAgentSessionServices,
} from "./core/agent-session/agent-session-services.ts";
import type { CreateAgentSessionOptions } from "./core/agent-session/sdk.ts";
import { formatNoModelsAvailableMessage } from "./core/auth/auth-guidance.ts";
import { AuthStorage, InMemoryAuthStorageBackend, ReadOnlyAuthStorage } from "./core/auth/auth-storage.ts";
import { attachBgSession, type BgCliSubcommand, runBgCliCommand } from "./core/background-sessions/client.ts";
import { BgDaemonServer, spawnDetachedBgProcess } from "./core/background-sessions/daemon.ts";
import { type BgSessionWorktree, findLiveBgSessionForSessionFile } from "./core/background-sessions/store.ts";
import { exportFromFile } from "./core/export-html/index.ts";
import type { InlineExtension } from "./core/extensions/types.ts";
import { applyHttpProxySettings, configureHttpDispatcher } from "./core/http/http-dispatcher.ts";
import { loadLocalEnv, localEnvPath } from "./core/lifecycle/local-env.ts";
import { restoreStdout, takeOverStdout } from "./core/lifecycle/output-guard.ts";
import { printTimings, resetTimings, time } from "./core/lifecycle/timings.ts";
import { resolveCliModel, resolveModelScopeWithDiagnostics, type ScopedModel } from "./core/models/model-resolver.ts";
import { ModelRuntime } from "./core/models/model-runtime.ts";
import { runAutoModeCommand } from "./core/permissions/auto-classifier/cli.ts";
import { setBypassDisabledByCli, setBypassState } from "./core/permissions/bypass-state.ts";
import { setPermissionPromptsEnabled } from "./core/permissions/gate.ts";
import { runPluginCli } from "./core/plugins/cli.ts";
import type { ProgressEvent } from "./core/resources/package-manager/types.ts";
import {
	formatMissingSessionCwdPrompt,
	getMissingSessionCwdIssue,
	getMissingSessionCwdOptions,
	MissingSessionCwdError,
} from "./core/session/session-cwd.ts";
import { assertValidSessionId, SessionLockError, SessionManager } from "./core/session/session-manager.ts";
import { collectSettingsDiagnostics, deduplicateDiagnostics } from "./core/settings/settings-diagnostics.ts";
import { SettingsManager } from "./core/settings/settings-manager.ts";
import { isToolModifier } from "./core/settings/store/settings-merge.ts";
import { type AppMode, resolveProjectTrusted } from "./core/trust/project-trust.ts";
import { hasTrustRequiringProjectResources, ProjectTrustStore } from "./core/trust/trust-manager.ts";
import {
	buildTmuxWorktreeArgs,
	createWorktree,
	type ManagedWorktree,
	type PrRef,
	type PrSessionCandidate,
	parsePrRef,
	resolveFromPr,
} from "./core/worktree/manager.ts";
import { builtInExtensions } from "./extensions/index.ts";
import { loadMcpCommand } from "./extensions/mcp/cli/cli.lazy.ts";
import {
	FORK_PREFIX_1H_ENV,
	FORK_SNAPSHOT_ENV,
	type ForkSnapshotManifest,
	readForkSnapshot,
} from "./extensions/subagent/fork/fork-snapshot.ts";
import { sweepExpiredOutputFiles } from "./fs/output-files.ts";
import { isLocalPath, normalizePath, resolvePath } from "./fs/paths.ts";
import { isOfflineModeEnabled } from "./management-http/offline-mode.ts";
import { runMigrations, showDeprecationWarnings } from "./migrations.ts";
import { writeDiagnosticsToStderr } from "./modes/diagnostics-stderr.ts";
import { InteractiveMode, runAcpMode, runPrintMode, runRpcMode } from "./modes/index.ts";
import { initTheme, setThemeJsonValidator, stopThemeWatcher } from "./modes/interactive/theme/theme.ts";
import { validateThemeJson } from "./modes/interactive/theme/theme-schema.ts";
import {
	createStructuredOutputToolDefinition,
	parseJsonSchemaInput,
	preflightJsonSchema,
} from "./modes/structured-output.ts";
import { handleConfigCommand, handlePackageCommand } from "./package-manager-cli.ts";
import { cleanupManagedInstall } from "./self-update/managed-install.ts";
import { cleanupWindowsSelfUpdateQuarantine } from "./self-update/windows-self-update.ts";

const EXTENSION_LOAD_FAILURE_HINT = `Hint: Start without extensions using "${APP_NAME} -ne".`;
const BG_SUBCOMMANDS: readonly BgCliSubcommand[] = ["agents", "attach", "logs", "stop", "kill", "rm", "respawn"];

function isBgCliSubcommand(value: string | undefined): value is BgCliSubcommand {
	return value !== undefined && (BG_SUBCOMMANDS as readonly string[]).includes(value);
}

function stripWorktreeAndTmuxArgs(args: readonly string[]): string[] {
	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === "--") {
			out.push(...args.slice(i));
			break;
		}
		if (arg === "--tmux" || arg.startsWith("--worktree=")) continue;
		if (arg === "-w" || arg === "--worktree") {
			const next = args[i + 1];
			if (next !== undefined && isSafeWorktreeNameArg(next)) i++;
			continue;
		}
		out.push(arg);
	}
	return out;
}

function extractSessionPrRef(session: { name?: string; allMessagesText?: string; prRef?: PrRef }): PrRef | undefined {
	if (session.prRef) return session.prRef;
	for (const text of [session.name, session.allMessagesText]) {
		if (!text) continue;
		const match = text.match(
			/https?:\/\/(?:(?:www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+|[^/\s]*gitlab[^/\s]*\/.+?\/-\/merge_requests\/\d+|(?:www\.)?bitbucket\.org\/[^/\s]+\/[^/\s]+\/pull-requests\/\d+)/i,
		);
		if (match) {
			const parsed = parsePrRef(match[0]);
			if (parsed) return parsed;
		}
	}
	return undefined;
}

function parseBgWorktreeEnv(raw: string | undefined): BgSessionWorktree | undefined {
	if (!raw) return undefined;
	try {
		const parsed = JSON.parse(raw) as Partial<BgSessionWorktree>;
		if (typeof parsed.dir === "string" && typeof parsed.branch === "string" && typeof parsed.repoRoot === "string") {
			return {
				dir: parsed.dir,
				branch: parsed.branch,
				repoRoot: parsed.repoRoot,
				...(typeof parsed.baseSha === "string" ? { baseSha: parsed.baseSha } : {}),
			};
		}
	} catch {
		// Ignore malformed env
	}
	return undefined;
}

/**
 * Read all content from piped stdin.
 * Returns undefined if stdin is a TTY (interactive terminal).
 */
async function readPipedStdin(): Promise<string | undefined> {
	// If stdin is a TTY, we're running interactively - don't read stdin
	if (process.stdin.isTTY) {
		return undefined;
	}

	return new Promise((resolve) => {
		const chunks: Buffer[] = [];
		process.stdin.on("data", (chunk: Buffer) => {
			chunks.push(chunk);
		});
		process.stdin.on("end", () => {
			resolve(decodeStdinBytes(Buffer.concat(chunks)).trim() || undefined);
		});
		process.stdin.resume();
	});
}

function isTruthyEnvFlag(value: string | undefined): boolean {
	if (!value) return false;
	return value === "1" || value.toLowerCase() === "true" || value.toLowerCase() === "yes";
}

function resolveAppMode(parsed: Args, stdinIsTTY: boolean, stdoutIsTTY: boolean): AppMode {
	if (parsed.mode === "rpc" || parsed.mode === "acp") {
		return parsed.mode;
	}
	if (parsed.mode === "json") {
		return "json";
	}
	if (parsed.print || !stdinIsTTY || !stdoutIsTTY) {
		return "print";
	}
	return "interactive";
}

/** Load `--output-schema` before any session work; it is valid only in print and json modes. */
function resolveOutputSchemaOrExit(parsed: Args, appMode: AppMode): Record<string, unknown> | undefined {
	if (parsed.outputSchema === undefined) return undefined;
	const loaded = loadOutputSchema(parsed.outputSchema, appMode);
	if (loaded.kind === "error") {
		console.error(chalk.red(`Error: ${loaded.message}`));
		process.exit(1);
	}
	return loaded.schema;
}

function toPrintOutputMode(appMode: AppMode): Exclude<Mode, "rpc" | "acp"> {
	return appMode === "json" ? "json" : "text";
}

function isPlainRuntimeMetadataCommand(parsed: Args): boolean {
	return !parsed.print && parsed.mode === undefined && (parsed.help === true || parsed.listModels !== undefined);
}

async function runAuthLoginCommand(args: string[]): Promise<number> {
	const cwd = process.cwd();
	const agentDir = getAgentDir();
	const settingsManager = SettingsManager.create(cwd, agentDir, { projectTrusted: false });
	applyHttpProxySettings(settingsManager.getGlobalSettings().httpProxy);
	configureHttpDispatcher(settingsManager.getHttpIdleTimeoutMs());
	const modelRuntime = await ModelRuntime.create({ allowModelNetwork: false, signal: AbortSignal.timeout(15_000) });

	const controller = new AbortController();
	const interrupt = () => controller.abort();
	process.on("SIGINT", interrupt);
	try {
		return await runAuthLogin(args, {
			modelRuntime,
			terminal: createProcessLoginTerminal(interrupt),
			agentDir,
			cwd,
			getDeviceId: () => settingsManager.getOrCreateDeviceId(),
			signal: controller.signal,
		});
	} finally {
		process.off("SIGINT", interrupt);
	}
}

async function runAuthLogoutCommand(args: string[]): Promise<number> {
	const signal = AbortSignal.timeout(15_000);
	const modelRuntime = await ModelRuntime.create({ allowModelNetwork: false, signal });
	return runAuthLogout(args, {
		modelRuntime,
		terminal: { write: (line) => console.log(line), error: (line) => console.error(line) },
		signal,
	});
}

async function runAuthCommand(args: string[]): Promise<boolean> {
	if (isAuthCommandHelp(args)) {
		printAuthCommandHelp();
		return true;
	}
	if (args[0] === "auth" && args[1] === "login") {
		// main() already applied --offline.
		process.exitCode = await runAuthLoginCommand(args.slice(2).filter((arg) => arg !== "--offline"));
		return true;
	}
	if (args[0] === "auth" && args[1] === "logout") {
		process.exitCode = await runAuthLogoutCommand(args.slice(2).filter((arg) => arg !== "--offline"));
		return true;
	}

	let command: AuthCommand | undefined;
	try {
		command = parseAuthCommand(args);
	} catch (error) {
		const message = error instanceof AuthCommandError ? error.message : "Failed to parse auth command";
		console.error(chalk.red(`Error: ${message}`));
		process.exitCode = 1;
		return true;
	}
	if (!command) return false;

	const parsed = parseArgs(command.args);
	if (parsed.unknownFlags.size > 0) {
		const option = parsed.unknownFlags.keys().next().value;
		console.error(chalk.red(`Unknown option --${option} for "${getAuthCommandName(command.kind)}".`));
		console.error(chalk.dim(`Use "${APP_NAME} --help" or "${getAuthCommandUsage(command.kind)}".`));
		process.exitCode = 1;
		return true;
	}
	try {
		if (parsed.diagnostics.length > 0) {
			throw new AuthCommandError(parsed.diagnostics.map((diagnostic) => diagnostic.message).join("\n"));
		}
		if (command.kind !== "check") {
			const signal = AbortSignal.timeout(15_000);
			const modelRuntime = await ModelRuntime.create({ allowModelNetwork: false, signal });
			const credential = await resolveCredentialForPrint(
				parsed,
				modelRuntime,
				command.kind,
				command.minExpiryMs,
				signal,
			);
			process.stdout.write(`${credential}\n`);
			return true;
		}

		const requestedAuth = validateAuthCommandArgs(parsed, command.kind);
		let result: AuthCheckResult;
		let credential: string | undefined;
		try {
			const credentials = command.noRefresh ? new ReadOnlyAuthStorage() : AuthStorage.create();
			const modelRuntime = await createAuthCheckModelRuntime(credentials);
			result = await checkProviderAuth(parsed, modelRuntime, { refresh: !command.noRefresh });
			if (command.credentials && result.status === "ready") {
				credential = await getProviderCredential(result.provider, modelRuntime, credentials, {
					refresh: !command.noRefresh,
				});
				if (!credential) {
					result = { status: "not_ready", provider: result.provider, reason: "credential_not_available" };
				}
			}
		} catch {
			result = {
				status: "invalid",
				provider: requestedAuth.provider ?? requestedAuth.model!,
				reason: "invalid_state",
			};
		}
		const output = command.json
			? JSON.stringify({ ...result, ...(credential ? { credentials: credential } : {}) })
			: (credential ?? result.status);
		process.stdout.write(`${output}\n`);
		process.exitCode = result.status === "ready" ? 0 : result.status === "not_ready" ? 1 : 2;
	} catch (error) {
		const message = error instanceof AuthCommandError ? error.message : "Failed to resolve credential";
		console.error(chalk.red(`Error: ${message}`));
		process.exitCode = command.kind === "check" ? 2 : 1;
	}
	return true;
}

async function prepareInitialMessage(
	parsed: Args,
	stdinContent?: string,
): Promise<{
	initialMessage?: string;
	initialImages?: ImageContent[];
}> {
	if (parsed.verbatimPrompts || parsed.fileArgs.length === 0) {
		return buildInitialMessage({ parsed, stdinContent });
	}

	// AgentSession resizes these after extension hooks select the request model.
	const { text, images } = await processFileArguments(parsed.fileArgs, { autoResizeImages: false });
	return buildInitialMessage({
		parsed,
		fileText: text,
		fileImages: images,
		stdinContent,
	});
}

/** Result from resolving a session argument */
type ResolvedSession =
	| { type: "path"; path: string } // Direct file path
	| { type: "local"; path: string } // Found in current project
	| { type: "global"; path: string; cwd: string } // Found in different project
	| { type: "not_found"; arg: string }; // Not found anywhere

/**
 * Resolve a session argument to a file path.
 * If it looks like a path, use as-is. Otherwise try to match as session ID prefix.
 */
function findLocalSessionByExactId(
	sessionId: string,
	cwd: string,
	sessionDir?: string,
): { type: "local"; path: string } | undefined {
	const path = SessionManager.findById(cwd, sessionId, sessionDir);
	return path ? { type: "local", path } : undefined;
}

async function resolveSessionPath(sessionArg: string, cwd: string, sessionDir?: string): Promise<ResolvedSession> {
	// If it looks like a file path, resolve it before handing it to the session manager.
	if (sessionArg.includes("/") || sessionArg.includes("\\") || sessionArg.endsWith(".jsonl")) {
		return { type: "path", path: resolvePath(sessionArg, cwd) };
	}

	// Exact IDs only require reading session headers. Fall back to the full
	// metadata listing for prefix matches.
	const exactLocalMatch = findLocalSessionByExactId(sessionArg, cwd, sessionDir);
	if (exactLocalMatch) {
		return exactLocalMatch;
	}

	const localSessions = await SessionManager.list(cwd, sessionDir);
	const localMatch = localSessions.find((s) => s.id.startsWith(sessionArg));

	if (localMatch) {
		return { type: "local", path: localMatch.path };
	}

	// Try global search across all projects
	const allSessions = await SessionManager.listAll(sessionDir);
	const globalMatch =
		allSessions.find((s) => s.id === sessionArg) ?? allSessions.find((s) => s.id.startsWith(sessionArg));

	if (globalMatch) {
		return { type: "global", path: globalMatch.path, cwd: globalMatch.cwd };
	}

	// Not found anywhere
	return { type: "not_found", arg: sessionArg };
}

/** Prompt user for yes/no confirmation */
async function promptConfirm(message: string): Promise<boolean> {
	return new Promise((resolve) => {
		const rl = createInterface({
			input: process.stdin,
			output: process.stdout,
		});
		rl.question(`${message} [y/N] `, (answer) => {
			rl.close();
			resolve(answer.toLowerCase() === "y" || answer.toLowerCase() === "yes");
		});
	});
}

function validateForkFlags(parsed: Args): void {
	if (!parsed.fork) return;

	const conflictingFlags = [
		parsed.session ? "--session" : undefined,
		parsed.continue ? "--continue" : undefined,
		parsed.resume ? "--resume" : undefined,
		parsed.noSession ? "--no-session" : undefined,
	].filter((flag): flag is string => flag !== undefined);

	if (conflictingFlags.length > 0) {
		console.error(chalk.red(`Error: --fork cannot be combined with ${conflictingFlags.join(", ")}`));
		process.exit(1);
	}
}

function validateSessionIdFlags(parsed: Args): void {
	if (parsed.sessionId === undefined) return;

	const conflictingFlags = [
		parsed.session ? "--session" : undefined,
		parsed.continue ? "--continue" : undefined,
		parsed.resume ? "--resume" : undefined,
	].filter((flag): flag is string => flag !== undefined);

	if (conflictingFlags.length > 0) {
		console.error(chalk.red(`Error: --session-id cannot be combined with ${conflictingFlags.join(", ")}`));
		process.exit(1);
	}

	try {
		assertValidSessionId(parsed.sessionId);
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(chalk.red(`Error: ${message}`));
		process.exit(1);
	}
}

function openSessionOrExit(path: string, sessionDir?: string, cwdOverride?: string): SessionManager {
	try {
		return SessionManager.open(path, sessionDir, cwdOverride);
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(chalk.red(`Error: ${message}`));
		process.exit(1);
	}
}

function readPromptFileOrExit(promptFile: string, cwd: string): string {
	const resolvedPath = resolvePath(promptFile, cwd);
	let content: string;
	try {
		content = readFileSync(resolvedPath, "utf-8");
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(chalk.red(`Error: Failed to read --prompt-file "${promptFile}": ${message}`));
		process.exit(1);
	}
	const tmpRoot = resolve(os.tmpdir());
	const rel = relative(tmpRoot, resolvedPath);
	const isInsideTmp = rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
	if (isInsideTmp && basename(resolvedPath).startsWith("nycode-prompt-")) {
		try {
			unlinkSync(resolvedPath);
		} catch {
			// ignore cleanup errors
		}
	}
	return content;
}

function forkSessionOrExit(sourcePath: string, cwd: string, sessionDir?: string, sessionId?: string): SessionManager {
	try {
		return SessionManager.forkFrom(sourcePath, cwd, sessionDir, { id: sessionId });
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(chalk.red(`Error: ${message}`));
		process.exit(1);
	}
}

export async function createSessionManager(
	parsed: Args,
	cwd: string,
	sessionDir: string | undefined,
	settingsManager: SettingsManager,
	appMode: AppMode = "interactive",
): Promise<SessionManager> {
	if (parsed.noSession || parsed.help || parsed.listModels !== undefined) {
		return SessionManager.inMemory(cwd, parsed.sessionId !== undefined ? { id: parsed.sessionId } : undefined);
	}

	if (parsed.fork) {
		if (parsed.sessionId) {
			const existingTarget = findLocalSessionByExactId(parsed.sessionId, cwd, sessionDir);
			if (existingTarget) {
				console.error(chalk.red(`Session already exists with id '${parsed.sessionId}'`));
				process.exit(1);
			}
		}

		const resolved = await resolveSessionPath(parsed.fork, cwd, sessionDir);

		switch (resolved.type) {
			case "path":
			case "local":
			case "global":
				return forkSessionOrExit(resolved.path, cwd, sessionDir, parsed.sessionId);

			case "not_found":
				console.error(chalk.red(`No session found matching '${resolved.arg}'`));
				process.exit(1);
		}
	}

	if (parsed.session) {
		const resolved = await resolveSessionPath(parsed.session, cwd, sessionDir);

		switch (resolved.type) {
			case "path":
			case "local":
				return openSessionOrExit(resolved.path, sessionDir);

			case "global": {
				if (appMode !== "interactive") {
					console.error(
						chalk.red(
							`Session '${parsed.session}' belongs to a different project (${resolved.cwd}). Pass --fork ${parsed.session} to fork it into the current directory in non-interactive mode.`,
						),
					);
					process.exit(1);
				}
				console.error(chalk.yellow(`Session found in different project: ${resolved.cwd}`));
				const shouldFork = await promptConfirm("Fork this session into current directory?");
				if (!shouldFork) {
					console.error(chalk.dim("Aborted."));
					process.exit(0);
				}
				return forkSessionOrExit(resolved.path, cwd, sessionDir);
			}

			case "not_found":
				console.error(chalk.red(`No session found matching '${resolved.arg}'`));
				process.exit(1);
		}
	}

	if (parsed.fromPr !== undefined) {
		const localSessions = await SessionManager.list(cwd, sessionDir);
		const allSessions = await SessionManager.listAll(sessionDir);
		const seenPaths = new Set<string>();
		const candidates: PrSessionCandidate[] = [];
		for (const s of [...localSessions, ...allSessions]) {
			if (seenPaths.has(s.path)) continue;
			seenPaths.add(s.path);
			candidates.push({
				id: s.id,
				path: s.path,
				name: s.name,
				cwd: s.cwd,
				prRef: extractSessionPrRef(s as { name?: string; allMessagesText?: string; prRef?: PrRef }),
			});
		}
		const resolved = await resolveFromPr({
			cwd,
			value: typeof parsed.fromPr === "string" ? parsed.fromPr : undefined,
			sessions: candidates,
		});
		if (resolved.kind === "matched") {
			return openSessionOrExit(resolved.session.path, sessionDir);
		}
		if (resolved.prRef?.branch) {
			try {
				execFileSync("git", ["checkout", resolved.prRef.branch], { cwd, stdio: "inherit" });
			} catch {
				if (resolved.prRef.number !== undefined) {
					try {
						execFileSync("gh", ["pr", "checkout", String(resolved.prRef.number)], { cwd, stdio: "inherit" });
					} catch (error: unknown) {
						const message = error instanceof Error ? error.message : String(error);
						console.error(chalk.red(`Error: ${resolved.reason} (checkout failed: ${message})`));
						process.exit(1);
					}
				} else {
					console.error(chalk.red(`Error: ${resolved.reason}`));
					process.exit(1);
				}
			}
			console.error(
				chalk.dim(
					`No existing session linked to PR ${resolved.prRef.url}; checked out branch ${resolved.prRef.branch} for a new session.`,
				),
			);
			return SessionManager.create(cwd, sessionDir, { id: parsed.sessionId });
		}
		console.error(chalk.red(`Error: ${resolved.reason}`));
		process.exit(1);
	}

	if (parsed.resume) {
		if (appMode !== "interactive") {
			console.error(
				chalk.red(
					"Error: --resume requires an interactive terminal. Use --session <id> or --continue in non-interactive mode.",
				),
			);
			process.exit(1);
		}
		try {
			const selectedPath = await selectSession(
				(onProgress, signal) => SessionManager.list(cwd, sessionDir, onProgress, signal),
				(onProgress, signal) => SessionManager.listAll(sessionDir, onProgress, signal),
				settingsManager,
			);
			if (!selectedPath) {
				console.log(chalk.dim("No session selected"));
				process.exit(0);
			}
			return SessionManager.open(selectedPath, sessionDir);
		} finally {
			stopThemeWatcher();
		}
	}

	if (parsed.continue) {
		return SessionManager.continueRecent(cwd, sessionDir);
	}

	if (parsed.sessionId) {
		const existingSession = findLocalSessionByExactId(parsed.sessionId, cwd, sessionDir);
		if (existingSession) {
			return SessionManager.open(existingSession.path, sessionDir);
		}
		console.error(
			chalk.yellow(
				`Warning: No project session found with id '${parsed.sessionId}'; creating a new session with that id.`,
			),
		);
	}

	return SessionManager.create(cwd, sessionDir, { id: parsed.sessionId });
}

function buildSessionOptions(
	parsed: Args,
	scopedModels: ScopedModel[],
	hasExistingSession: boolean,
	modelRuntime: ModelRuntime,
	settingsManager: SettingsManager,
	forkSnapshot?: ForkSnapshotManifest,
	parsedJsonSchema?: Record<string, unknown>,
): {
	options: CreateAgentSessionOptions;
	cliThinkingFromModel: boolean;
	diagnostics: AgentSessionRuntimeDiagnostic[];
} {
	const options: CreateAgentSessionOptions = {};
	const diagnostics: AgentSessionRuntimeDiagnostic[] = [];
	let cliThinkingFromModel = false;

	// Model from CLI
	// - supports --provider <name> --model <pattern>
	// - supports --model <provider>/<pattern>
	if (parsed.provider && !parsed.model) {
		diagnostics.push({
			type: "error",
			message: `--provider requires --model (for example: --provider ${parsed.provider} --model <pattern>)`,
		});
	}
	if (parsed.model) {
		const resolved = resolveCliModel({
			cliProvider: parsed.provider,
			cliModel: parsed.model,
			cliThinking: parsed.thinking,
			inlineApiKey: Boolean(parsed.apiKey),
			modelRuntime,
		});
		if (resolved.warning) {
			diagnostics.push({ type: "warning", message: resolved.warning });
		}
		if (resolved.error) {
			diagnostics.push({ type: "error", message: resolved.error });
		}
		if (resolved.model) {
			options.model = resolved.model;
			// Allow "--model <pattern>:<thinking>" as a shorthand.
			// Explicit --thinking still takes precedence (applied later).
			if (!parsed.thinking && resolved.thinkingLevel) {
				options.thinkingLevel = resolved.thinkingLevel;
				cliThinkingFromModel = true;
			}
		}
	}

	if (!options.model && scopedModels.length > 0 && !hasExistingSession) {
		// Check if saved default is in scoped models - use it if so, otherwise first scoped model
		const savedProvider = settingsManager.getDefaultProvider();
		const savedModelId = settingsManager.getDefaultModel();
		const savedModel = savedProvider && savedModelId ? modelRuntime.getModel(savedProvider, savedModelId) : undefined;
		const savedInScope = savedModel ? scopedModels.find((sm) => modelsAreEqual(sm.model, savedModel)) : undefined;

		if (savedInScope) {
			options.model = savedInScope.model;
			// Use thinking level from scoped model config if explicitly set
			if (!parsed.thinking && savedInScope.thinkingLevel) {
				options.thinkingLevel = savedInScope.thinkingLevel;
			}
		} else {
			options.model = scopedModels[0].model;
			// Use thinking level from first scoped model if explicitly set
			if (!parsed.thinking && scopedModels[0].thinkingLevel) {
				options.thinkingLevel = scopedModels[0].thinkingLevel;
			}
		}
	}

	// Thinking level from CLI (takes precedence over scoped model thinking levels set above)
	if (parsed.thinking) {
		options.thinkingLevel = parsed.thinking;
	}

	if (forkSnapshot) {
		if (!options.model && forkSnapshot.modelProvider && forkSnapshot.modelId) {
			const forkModel = modelRuntime.getModel(forkSnapshot.modelProvider, forkSnapshot.modelId);
			if (forkModel) {
				options.model = forkModel;
			}
		}
		if (
			!parsed.thinking &&
			!options.thinkingLevel &&
			forkSnapshot.thinkingLevel &&
			isValidThinkingLevel(forkSnapshot.thinkingLevel)
		) {
			options.thinkingLevel = forkSnapshot.thinkingLevel;
		}
	}

	// Scoped models for Ctrl+P cycling
	// Keep thinking level undefined when not explicitly set in the model pattern.
	// Undefined means "inherit current session thinking level" during cycling.
	if (scopedModels.length > 0) {
		options.scopedModels = scopedModels.map((sm) => ({
			model: sm.model,
			thinkingLevel: sm.thinkingLevel,
		}));
	}

	// API key from CLI - set as a non-persistent runtime override
	// (handled by caller before createAgentSession)

	// Tools
	if (parsed.noTools) {
		options.noTools = "all";
	} else if (parsed.noBuiltinTools) {
		options.noTools = "builtin";
	}
	if (parsed.tools) {
		options.tools = [...parsed.tools];
	} else if (forkSnapshot && !parsed.noTools && !parsed.noBuiltinTools) {
		if (forkSnapshot.activeTools.length > 0) {
			options.tools = [...forkSnapshot.activeTools];
		} else {
			options.noTools = "all";
		}
	}
	if (parsedJsonSchema) {
		options.customTools = [...(options.customTools ?? []), createStructuredOutputToolDefinition(parsedJsonSchema)];
	}
	if (parsed.excludeTools) {
		options.excludeTools = [...parsed.excludeTools];
	}
	if (parsed.restricted && !parsed.tools) {
		const restrictedExcluded = [
			"bash",
			"powershell",
			"run",
			"task_stop",
			"monitor",
			"codemode",
			"web_fetch",
			"web_search",
		];
		options.excludeTools = [...new Set([...(options.excludeTools ?? []), ...restrictedExcluded])];
	}
	if (parsed.maxBudgetUsd !== undefined) {
		options.maxBudgetUsd = parsed.maxBudgetUsd;
	} else if (process.env.NYCODE_MAX_BUDGET_USD !== undefined) {
		const envBudget = Number(process.env.NYCODE_MAX_BUDGET_USD);
		if (Number.isFinite(envBudget) && envBudget >= 0) {
			options.maxBudgetUsd = envBudget;
		}
	}
	if (parsed.maxTurns !== undefined) {
		options.maxTurns = parsed.maxTurns;
	}
	if (parsed.fallbackModel) {
		options.fallbackModel = parsed.fallbackModel;
	}
	if (parsed.excludeDynamicSystemPromptSections) {
		options.excludeDynamicSystemPromptSections = true;
	}

	return { options, cliThinkingFromModel, diagnostics };
}

function resolveCliPaths(cwd: string, paths: string[] | undefined): string[] | undefined {
	return paths?.map((value) => (isLocalPath(value) ? resolvePath(value, cwd) : value));
}

export interface MainOptions {
	extensionFactories?: InlineExtension[];
}

export async function main(cliArgs: string[], options?: MainOptions) {
	resetTimings();
	// First, before anything reads the agent dir, and before subcommands are recognized so the flag works with them.
	// Modules have already loaded at this point: a value they cached from getAgentDir() at load ignores the flag.
	const agentDirArg = applyAgentDirArg(cliArgs);
	if (agentDirArg.kind === "error") {
		console.error(chalk.red(`Error: ${agentDirArg.message}`));
		process.exit(1);
	}
	const args = agentDirArg.args;
	// Taken in every mode, before anything starts a child process: nycode reports its own resume command, and
	// shells, editors and extension processes it starts must not replace it or register commands that later
	// run with the user's rights (OSC 7577).
	const programResumeToken = takeProgramResumeToken();
	// nycode: K12 local.env loader (D-52), before anything reads the environment
	loadLocalEnv(localEnvPath(getAgentDir()));
	// Commands and startup selectors can load user-authored themes before runtime creation.
	setThemeJsonValidator(validateThemeJson);
	const extensionFactories = [...builtInExtensions, ...(options?.extensionFactories ?? [])];
	const offlineMode = args.includes("--offline") || isOfflineModeEnabled();
	if (offlineMode) {
		process.env.NYCODE_OFFLINE = "1";
		process.env.NYCODE_SKIP_VERSION_CHECK = "1";
	}

	if (await runAuthCommand(args)) {
		return;
	}

	if (process.platform === "win32") {
		cleanupWindowsSelfUpdateQuarantine(getPackageDir());
	}
	cleanupManagedInstall();
	setImmediate(() => {
		void sweepExpiredOutputFiles().catch(() => {});
	});

	let cwd: string;
	try {
		cwd = process.cwd();
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		console.error(
			chalk.red(
				"Error: The current working directory no longer exists. Change to an existing directory and try again.",
			),
		);
		process.exit(1);
	}
	const agentDir = getAgentDir();
	const bootstrapSettingsManager = SettingsManager.create(cwd, agentDir, { projectTrusted: false });
	applyHttpProxySettings(bootstrapSettingsManager.getGlobalSettings().httpProxy);
	configureHttpDispatcher();

	if (await handlePackageCommand(args, { extensionFactories })) {
		const exitCode = process.exitCode ?? 0;
		if (process.platform === "win32" && exitCode === 0 && args[0] === "update") {
			// We normally prefer process.exit(0) for package commands so bad extensions cannot keep
			// one-shot commands alive. On Windows, Node can assert after fetch() if process.exit(0)
			// runs during teardown; let successful `nycode update` drain naturally instead.
			// https://github.com/nodejs/node/issues/56645
			return;
		}
		process.exit(exitCode);
		return;
	}

	if (await handleConfigCommand(args, { extensionFactories })) {
		return;
	}

	if (args[0] === "mcp") {
		const { runMcpCommand } = await loadMcpCommand();
		process.exitCode = await runMcpCommand(args.slice(1), { cwd, agentDir });
		return;
	}

	if (await handleGovernanceCommand(args, { cwd, agentDir })) {
		return;
	}

	if (args[0] === "plugin") {
		const res = await runPluginCli(args.slice(1), { cwd, agentDir });
		if (res.output) console.log(res.output);
		if (res.error) console.error(chalk.red(`Error: ${res.error}`));
		process.exitCode = res.exitCode;
		return;
	}

	if (args[0] === "auto-mode") {
		process.exitCode = await runAutoModeCommand(args.slice(1), {
			cwd,
			settingsFile: join(agentDir, "settings.json"),
		});
		return;
	}

	if (isBgCliSubcommand(args[0])) {
		process.exitCode = await runBgCliCommand(args[0], args.slice(1), { agentDir });
		return;
	}

	const parsed = parseArgs(args);
	if (parsed.diagnostics.length > 0) {
		for (const d of parsed.diagnostics) {
			const color = d.type === "error" ? chalk.red : chalk.yellow;
			console.error(color(`${d.type === "error" ? "Error" : "Warning"}: ${d.message}`));
		}
		if (parsed.diagnostics.some((d) => d.type === "error")) {
			process.exit(1);
		}
	}
	time("parseArgs");

	if (parsed.version) {
		console.log(VERSION);
		process.exit(0);
	}

	if (parsed.export) {
		let result: string;
		try {
			const outputPath = parsed.messages.length > 0 ? parsed.messages[0] : undefined;
			result = await exportFromFile(parsed.export, outputPath);
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : "Failed to export session";
			console.error(chalk.red(`Error: ${message}`));
			process.exit(1);
		}
		console.log(`Exported to: ${result}`);
		process.exit(0);
	}

	let createdWorktree: ManagedWorktree | undefined;
	if (parsed.worktree !== undefined && !parsed.help && parsed.listModels === undefined) {
		const projectTrusted = parsed.projectTrustOverride === true || new ProjectTrustStore(agentDir).get(cwd) === true;
		const wtSettings = SettingsManager.create(cwd, agentDir, { projectTrusted }).getSettings().worktree;
		const wtResult = await createWorktree({
			repoCwd: cwd,
			name: typeof parsed.worktree === "string" ? parsed.worktree : undefined,
			baseRef: wtSettings?.baseRef,
			sparsePaths: wtSettings?.sparsePaths,
			symlinkDirectories: wtSettings?.symlinkDirectories,
			projectTrusted,
		});
		if (wtResult.kind === "error") {
			console.error(chalk.red(`Error: Failed to create worktree: ${wtResult.error}`));
			process.exit(1);
		}
		createdWorktree = wtResult.worktree;
		if (parsed.tmux) {
			const windowName = typeof parsed.worktree === "string" ? parsed.worktree : basename(wtResult.worktree.dir);
			const childArgs = stripWorktreeAndTmuxArgs(args);
			const command = [process.execPath, process.argv[1] ?? "", ...childArgs].filter(Boolean);
			const tmuxArgs = buildTmuxWorktreeArgs({
				worktreeDir: wtResult.worktree.dir,
				windowName,
				command,
			});
			try {
				execFileSync("tmux", tmuxArgs, { cwd: wtResult.worktree.dir, stdio: "inherit" });
			} catch (error: unknown) {
				const message = error instanceof Error ? error.message : String(error);
				console.error(chalk.red(`Error: Failed to open tmux window: ${message}`));
				process.exit(1);
			}
			console.log(`Opened worktree ${wtResult.worktree.dir} in tmux window "${windowName}".`);
			process.exit(0);
		}
		cwd = wtResult.worktree.dir;
		process.chdir(cwd);
	}

	if (parsed.background && !parsed.help && parsed.listModels === undefined && process.env.NYCODE_BG_DAEMON !== "1") {
		const bgId = `bg-${randomUUID().slice(0, 8)}`;
		const childArgs = [process.argv[1] ?? "", ...stripWorktreeAndTmuxArgs(args)].filter(Boolean);
		const bgWorktree: BgSessionWorktree | undefined = createdWorktree
			? {
					dir: createdWorktree.dir,
					branch: createdWorktree.branch,
					repoRoot: createdWorktree.repoRoot,
					baseSha: createdWorktree.baseSha,
				}
			: undefined;
		const spawned = spawnDetachedBgProcess({
			command: process.execPath,
			args: childArgs,
			cwd,
			env: {
				...process.env,
				NYCODE_BG_DAEMON: "1",
				NYCODE_BG_ID: bgId,
				...(bgWorktree ? { NYCODE_BG_WORKTREE: JSON.stringify(bgWorktree) } : {}),
			},
		});
		if (spawned.kind === "error") {
			console.error(chalk.red(`Error: ${spawned.error}`));
			process.exit(1);
		}
		console.log(`Started background session ${bgId} (pid ${spawned.pid})`);
		process.exit(0);
	}

	let appMode = resolveAppMode(parsed, process.stdin.isTTY, process.stdout.isTTY);
	const bareMode = parsed.bare === true || isBareMode();
	if (parsed.bare) {
		process.env.NYCODE_BARE = "1";
	}
	if (parsed.managedOnly) {
		process.env.NYCODE_INSTRUCTION_FILES = "managed-only";
		parsed.unknownFlags.set("managed-only", true);
	}
	if (parsed.forwardSubagentText) {
		process.env.NYCODE_FORWARD_SUBAGENT_TEXT = "1";
	}
	let forkSnapshot: ForkSnapshotManifest | undefined;
	if (parsed.forkFromSnapshot && !parsed.help && parsed.listModels === undefined) {
		try {
			forkSnapshot = readForkSnapshot(resolvePath(parsed.forkFromSnapshot, cwd));
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(chalk.red(`Error: ${message}`));
			process.exit(1);
		}
		process.env[FORK_SNAPSHOT_ENV] = "1";
		process.env[FORK_PREFIX_1H_ENV] = forkSnapshot.prefixCache1h ? "1" : "0";
	}
	let parsedJsonSchema: Record<string, unknown> | undefined;
	if (parsed.jsonSchemaRaw !== undefined && !parsed.help && parsed.listModels === undefined) {
		try {
			parsedJsonSchema = parseJsonSchemaInput(parsed.jsonSchemaRaw, cwd);
			preflightJsonSchema(parsedJsonSchema);
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(chalk.red(`Error: ${message}`));
			process.exit(1);
		}
	}
	if (parsed.promptFile !== undefined && !parsed.help && parsed.listModels === undefined) {
		const promptFileContent = readPromptFileOrExit(parsed.promptFile, cwd);
		parsed.messages.unshift(promptFileContent);
	}
	if (parsed.restricted) {
		setBypassDisabledByCli(true);
		parsed.bypassPermissions = false;
		parsed.projectTrustOverride = false;
	}
	if (parsed.safeMode) {
		parsed.bypassPermissions = false;
		parsed.projectTrustOverride = false;
	}
	if (parsed.permissionMode !== undefined) {
		if (parsed.permissionMode === "bypassPermissions") {
			parsed.bypassPermissions = true;
			process.env.NYCODE_PERMISSION_MODE = "bypassPermissions";
		} else if (parsed.permissionMode === "plan") {
			parsed.unknownFlags.set("plan", true);
			process.env.NYCODE_PERMISSION_MODE = "plan";
		} else {
			process.env.NYCODE_PERMISSION_MODE = parsed.permissionMode;
		}
	}
	if (parsed.permissionPrompts !== undefined) {
		setPermissionPromptsEnabled(parsed.permissionPrompts);
	} else if (parsed.safeMode && appMode !== "interactive") {
		setPermissionPromptsEnabled(false);
	} else {
		setPermissionPromptsEnabled(true);
	}
	const shouldTakeOverStdout = appMode !== "interactive" && !isPlainRuntimeMetadataCommand(parsed);
	if (shouldTakeOverStdout) {
		takeOverStdout();
	}

	if ((parsed.mode === "rpc" || parsed.mode === "acp") && parsed.fileArgs.length > 0) {
		console.error(chalk.red(`Error: @file arguments are not supported in ${parsed.mode.toUpperCase()} mode`));
		process.exit(1);
	}

	validateForkFlags(parsed);
	validateSessionIdFlags(parsed);
	const outputSchema = resolveOutputSchemaOrExit(parsed, appMode);

	// Run migrations (pass cwd for project-local migrations)
	const { migratedAuthProviders: migratedProviders, deprecationWarnings } = runMigrations(cwd);
	time("runMigrations");

	const startupSettingsManager = SettingsManager.create(cwd, agentDir);
	// nycode: K11 --bypass/--safe, NYCODE_BYPASS_PERMISSIONS and permissions.bypass set the state both engines read
	setBypassState(startupSettingsManager.getBypassPermissions(parsed.bypassPermissions));
	const startupSettingsDiagnostics = collectSettingsDiagnostics(startupSettingsManager);

	// Experimental first-time setup: analytics opt-in.
	// Runs before any runtime services are created so the chosen settings apply everywhere.
	if (appMode === "interactive" && !parsed.help && parsed.listModels === undefined && shouldRunFirstTimeSetup()) {
		await showFirstTimeSetup(startupSettingsManager);
		time("firstTimeSetup");
	}

	if (appMode === "interactive" && parsed.useTheme !== undefined) {
		startupSettingsManager.applyOverrides({ theme: parsed.useTheme });
	}

	// Decide the final runtime cwd before creating cwd-bound runtime services.
	// --session and --resume may select a session from another project, so project-local
	// settings, resources, provider registrations, and models must be resolved only after
	// the target session cwd is known. The startup-cwd settings manager is used only for
	// sessionDir lookup during session selection.
	const envSessionDir = process.env[ENV_SESSION_DIR];
	const sessionDir =
		(parsed.sessionDir ? normalizePath(parsed.sessionDir) : undefined) ??
		(envSessionDir ? expandTildePath(envSessionDir) : undefined) ??
		startupSettingsManager.getSessionDir();
	let sessionManager: SessionManager;
	try {
		sessionManager = forkSnapshot
			? openSessionOrExit(forkSnapshot.sessionFileSnapshotPath, sessionDir, cwd)
			: await createSessionManager(parsed, cwd, sessionDir, startupSettingsManager, appMode);
	} catch (error: unknown) {
		// Another Nycode process is writing the chosen session (--continue, --resume, --session-id): say so plainly.
		if (!(error instanceof SessionLockError)) throw error;
		console.error(chalk.red(`Error: ${error.message}`));
		process.exit(1);
	}
	const resolvedSessionFile = sessionManager.getSessionFile();
	if (
		resolvedSessionFile &&
		(parsed.session !== undefined || parsed.resume === true || parsed.fromPr !== undefined) &&
		appMode === "interactive" &&
		process.stdin.isTTY &&
		process.stdout.isTTY &&
		process.env.NYCODE_BG_DAEMON !== "1"
	) {
		const liveBg = findLiveBgSessionForSessionFile(agentDir, resolvedSessionFile);
		if (liveBg) {
			console.error(chalk.dim(`Session is owned by live background daemon ${liveBg.id}; attaching...`));
			const attachResult = await attachBgSession({
				agentDir,
				target: liveBg.id,
				input: process.stdin,
				output: process.stdout,
			});
			stopThemeWatcher();
			if (attachResult.kind === "error") {
				console.error(chalk.red(`Error: ${attachResult.error}`));
				process.exitCode = 1;
			} else if (attachResult.kind === "rejected") {
				console.error(chalk.red(`Error: ${attachResult.reason}`));
				process.exitCode = 1;
			}
			return;
		}
	}
	const missingSessionCwdIssue = getMissingSessionCwdIssue(sessionManager, cwd);
	if (missingSessionCwdIssue) {
		if (appMode === "interactive") {
			const sessionFile = missingSessionCwdIssue.sessionFile!;
			const choice = await showStartupSelector(
				startupSettingsManager,
				formatMissingSessionCwdPrompt(missingSessionCwdIssue),
				getMissingSessionCwdOptions(missingSessionCwdIssue),
			);
			switch (choice) {
				case "continue": {
					const reopened = SessionManager.open(sessionFile, sessionDir, cwd);
					// The first manager holds a share of the same file lock; drop it so the lock ends with the session.
					sessionManager.dispose();
					sessionManager = reopened;
					break;
				}
				// Fork like `--session <id>` from another project, so the choice sticks without rewriting history (#11060).
				case "fork": {
					const forked = forkSessionOrExit(sessionFile, cwd, sessionDir);
					sessionManager.dispose();
					sessionManager = forked;
					break;
				}
				case undefined:
					process.exit(0);
			}
		} else {
			console.error(chalk.red(new MissingSessionCwdError(missingSessionCwdIssue).message));
			process.exit(1);
		}
	}
	if (parsed.name !== undefined) {
		const name = normalizeSessionName(parsed.name);
		if (name === undefined) {
			console.error(chalk.red("Error: --name requires a non-empty value"));
			process.exit(1);
		}
		sessionManager.appendSessionInfo(name);
	}
	time("createSessionManager");

	const trustStore = new ProjectTrustStore(agentDir);
	const sessionCwd = sessionManager.getCwd();
	const autoTrustOnReloadCwd =
		parsed.projectTrustOverride === undefined && !hasTrustRequiringProjectResources(sessionCwd)
			? sessionCwd
			: undefined;
	const trustPromptMode: AppMode = parsed.help || parsed.listModels !== undefined ? "print" : appMode;
	const projectTrustByCwd = new Map<string, boolean>();

	const resolvedExtensionPaths = resolveCliPaths(cwd, parsed.extensions);
	const resolvedSkillPaths = resolveCliPaths(cwd, parsed.skills);
	const resolvedPromptTemplatePaths = resolveCliPaths(cwd, parsed.promptTemplates);
	const resolvedThemePaths = resolveCliPaths(cwd, parsed.themes);
	// Interactive mode installs and refreshes packages again on /reload, /new, /resume and /fork while the TUI
	// draws on the terminal, where git and npm output would corrupt its screen (#11264). Their output is
	// captured, and until the TUI starts each install is announced on stderr instead.
	const packageCommandOutput = appMode === "interactive" ? "capture" : "inherit";
	let announcePackageInstalls = packageCommandOutput === "capture";
	const onPackageProgress = (event: ProgressEvent) => {
		if (announcePackageInstalls && event.type === "start" && event.message) {
			console.error(chalk.dim(event.message));
		}
	};
	// The CLI's resource flags; ACP sessions (`--mode acp`) get them too.
	const cliResourceLoaderOptions = {
		packageCommandOutput,
		onPackageProgress,
		additionalExtensionPaths: resolvedExtensionPaths,
		additionalSkillPaths: resolvedSkillPaths,
		additionalPromptTemplatePaths: resolvedPromptTemplatePaths,
		additionalThemePaths: resolvedThemePaths,
		noExtensions: parsed.noExtensions,
		disabledBuiltinExtensions: parsed.noMcp ? ["mcp"] : undefined,
		noSkills: parsed.noSkills || bareMode,
		noPromptTemplates: parsed.noPromptTemplates || bareMode,
		noThemes: parsed.noThemes || bareMode,
		noContextFiles: parsed.noContextFiles || bareMode,
		systemPrompt: forkSnapshot ? forkSnapshot.systemPrompt : parsed.systemPrompt,
		appendSystemPrompt: parsed.appendSystemPrompt,
		extensionFactories,
	} satisfies CreateAgentSessionServicesOptions["resourceLoaderOptions"];
	const createRuntime: CreateAgentSessionRuntimeFactory = async ({
		cwd,
		agentDir,
		sessionManager,
		sessionStartEvent,
		projectTrustContext,
	}) => {
		const isInitialRuntime = sessionStartEvent === undefined;
		const projectTrustDiagnostics: AgentSessionRuntimeDiagnostic[] = [];
		const cachedProjectTrust = projectTrustByCwd.get(cwd);
		const hasTrustRequiringResources = hasTrustRequiringProjectResources(cwd);
		const shouldResolveProjectTrust =
			parsed.projectTrustOverride === undefined && cachedProjectTrust === undefined && hasTrustRequiringResources;
		const projectTrusted = shouldResolveProjectTrust
			? false
			: (cachedProjectTrust ?? parsed.projectTrustOverride ?? trustStore.get(cwd) ?? !hasTrustRequiringResources);
		const runtimeSettingsManager = SettingsManager.create(cwd, agentDir, { projectTrusted });
		const bareModelRuntime = bareMode
			? await ModelRuntime.create({
					credentials: AuthStorage.fromStorage(new InMemoryAuthStorageBackend()),
					modelsPath: join(agentDir, "models.json"),
					signal: AbortSignal.timeout(15_000),
				})
			: undefined;
		const services = await createAgentSessionServices({
			cwd,
			agentDir,
			settingsManager: runtimeSettingsManager,
			...(bareModelRuntime ? { modelRuntime: bareModelRuntime } : {}),
			modelRuntimeSignal: AbortSignal.timeout(15_000),
			extensionFlagValues: parsed.unknownFlags,
			resourceLoaderReloadOptions: shouldResolveProjectTrust
				? {
						resolveProjectTrust: async ({ extensionsResult }) => {
							const trusted = await resolveProjectTrusted({
								cwd,
								trustStore,
								trustOverride: parsed.projectTrustOverride,
								defaultProjectTrust: startupSettingsManager.getDefaultProjectTrust(),
								extensionsResult,
								projectTrustContext:
									projectTrustContext ??
									createProjectTrustContext({
										cwd,
										mode: isInitialRuntime ? trustPromptMode : appMode,
										settingsManager: startupSettingsManager,
										hasUI: isInitialRuntime && trustPromptMode === "interactive",
									}),
								onExtensionError: (message) => projectTrustDiagnostics.push({ type: "warning", message }),
							});
							projectTrustByCwd.set(cwd, trusted);
							return trusted;
						},
					}
				: undefined,
			resourceLoaderOptions: cliResourceLoaderOptions,
		});
		const { settingsManager, modelRuntime, resourceLoader } = services;
		const diagnostics: AgentSessionRuntimeDiagnostic[] = [
			...projectTrustDiagnostics,
			...services.diagnostics,
			...collectSettingsDiagnostics(settingsManager),
			...resourceLoader.getExtensions().errors.map(({ path, error }) => ({
				type: "error" as const,
				message: `Failed to load extension "${path}": ${error}`,
			})),
			...(resourceLoader.getExtensions().warnings ?? []).map(({ path, warning }) => ({
				type: "warning" as const,
				message: `Extension package "${path}": ${warning}`,
			})),
		];

		const modelPatterns = parsed.models ?? settingsManager.getEnabledModels(cwd);
		const { scopedModels, diagnostics: modelScopeDiagnostics } =
			modelPatterns && modelPatterns.length > 0
				? await resolveModelScopeWithDiagnostics(modelPatterns, modelRuntime, {
						signal: AbortSignal.timeout(15_000),
					})
				: { scopedModels: [], diagnostics: [] };
		// Returned as diagnostics instead of printed: this factory runs again on /new, /resume and /fork,
		// while the interactive TUI draws on the terminal (#11264).
		diagnostics.push(...modelScopeDiagnostics);
		const {
			options: sessionOptions,
			cliThinkingFromModel,
			diagnostics: sessionOptionDiagnostics,
		} = buildSessionOptions(
			parsed,
			scopedModels,
			sessionManager.buildSessionContext().messages.length > 0,
			modelRuntime,
			settingsManager,
			forkSnapshot,
			parsedJsonSchema,
		);
		diagnostics.push(...sessionOptionDiagnostics);

		// Propagate root CLI --tools (explicit allowlist only, never +/- modifiers) and --exclude-tools
		// restrictions monotonically to child subagents (#75).
		if (
			sessionOptions.tools &&
			sessionOptions.tools.length > 0 &&
			!sessionOptions.tools.some(isToolModifier) &&
			process.env.NYCODE_SUBAGENT_ALLOWED_TOOLS === undefined
		) {
			process.env.NYCODE_SUBAGENT_ALLOWED_TOOLS = sessionOptions.tools.join(",");
		}
		if (
			sessionOptions.excludeTools &&
			sessionOptions.excludeTools.length > 0 &&
			process.env.NYCODE_SUBAGENT_DISALLOWED_TOOLS === undefined
		) {
			process.env.NYCODE_SUBAGENT_DISALLOWED_TOOLS = sessionOptions.excludeTools.join(",");
		}

		if (parsed.apiKey) {
			if (!sessionOptions.model) {
				diagnostics.push({
					type: "error",
					message: "--api-key requires a model to be specified via --model, --provider/--model, or --models",
				});
			} else {
				await modelRuntime.setRuntimeApiKey(sessionOptions.model.provider, parsed.apiKey);
			}
		}

		const created = await createAgentSessionFromServices({
			services,
			sessionManager,
			sessionStartEvent,
			model: sessionOptions.model,
			thinkingLevel: sessionOptions.thinkingLevel,
			scopedModels: sessionOptions.scopedModels,
			tools: sessionOptions.tools,
			excludeTools: sessionOptions.excludeTools,
			noTools: sessionOptions.noTools,
			customTools: sessionOptions.customTools,
			maxBudgetUsd: sessionOptions.maxBudgetUsd,
			maxTurns: sessionOptions.maxTurns,
			fallbackModel: sessionOptions.fallbackModel,
			excludeDynamicSystemPromptSections: sessionOptions.excludeDynamicSystemPromptSections,
			outputSchema,
		});
		const cliThinkingOverride =
			parsed.thinking !== undefined ||
			cliThinkingFromModel ||
			(forkSnapshot !== undefined &&
				forkSnapshot.thinkingLevel !== "" &&
				isValidThinkingLevel(forkSnapshot.thinkingLevel));
		if (created.session.model && cliThinkingOverride) {
			created.session.setThinkingLevel(created.session.thinkingLevel);
		}
		// "Could not restore model x/y. Using a/b." is set again on /resume and /fork. As a diagnostic, every
		// mode reports it at startup and after each replacement. Without any model, the message is login
		// guidance instead: interactive mode shows it at startup, the other modes exit with it below.
		if (
			created.modelFallbackMessage &&
			(created.session.model || created.modelFallbackMessage !== formatNoModelsAvailableMessage())
		) {
			diagnostics.push({ type: "warning", message: created.modelFallbackMessage });
		}

		return {
			...created,
			services,
			diagnostics,
		};
	};
	time("createRuntime");
	const runtime = await createAgentSessionRuntime(createRuntime, {
		cwd: sessionManager.getCwd(),
		agentDir,
		sessionManager,
	});
	time("createAgentSessionRuntime");
	const { services, session, modelFallbackMessage } = runtime;
	const { settingsManager, modelRuntime, resourceLoader } = services;
	if (parsed.unknownFlags.size > 0) {
		const loadedExtensions = resourceLoader.getExtensions();
		reconcileExtensionFlags(args, parsed, loadedExtensions.extensions);
		for (const [name, val] of parsed.unknownFlags) {
			if (typeof val === "boolean") {
				loadedExtensions.runtime.flagValues.set(name, val);
			}
		}
	}
	setCapabilityOverrides(settingsManager.getTerminalCapabilityOverrides());
	applyHttpProxySettings(settingsManager.getGlobalSettings().httpProxy);
	configureHttpDispatcher(settingsManager.getHttpIdleTimeoutMs());

	// Taking them marks them reported, so the modes do not report them again after a session replacement.
	const startupDiagnostics = deduplicateDiagnostics([
		...startupSettingsDiagnostics,
		...runtime.takeUnreportedDiagnostics(),
	]);
	const hasRuntimeErrors = runtime.diagnostics.some((diagnostic) => diagnostic.type === "error");

	if (parsed.help) {
		writeDiagnosticsToStderr(startupDiagnostics);
		const extensionFlags = resourceLoader
			.getExtensions()
			.extensions.flatMap((extension) => Array.from(extension.flags.values()));
		printHelp(extensionFlags);
		process.exit(0);
	}

	if (parsed.listModels !== undefined) {
		writeDiagnosticsToStderr(startupDiagnostics);
		const searchPattern = typeof parsed.listModels === "string" ? parsed.listModels : undefined;
		await listModels(modelRuntime, searchPattern, AbortSignal.timeout(15_000));
		process.exit(0);
	}

	// Read piped stdin content (if any) - skip for RPC mode which uses stdin for JSON-RPC
	let stdinContent: string | undefined;
	if (appMode !== "rpc" && appMode !== "acp") {
		stdinContent = await readPipedStdin();
		if (stdinContent !== undefined && appMode === "interactive") {
			appMode = "print";
		}
	}
	time("readPipedStdin");

	const { initialMessage, initialImages } = await prepareInitialMessage(parsed, stdinContent);
	time("prepareInitialMessage");
	initTheme(settingsManager.getTheme(), appMode === "interactive");
	time("initTheme");

	// Show deprecation warnings in interactive mode
	if (appMode === "interactive" && deprecationWarnings.length > 0) {
		await showDeprecationWarnings(deprecationWarnings);
	}

	time("resolveModelScope");
	if (appMode !== "interactive" || hasRuntimeErrors) {
		writeDiagnosticsToStderr(startupDiagnostics);
	}
	if (hasRuntimeErrors) {
		if (runtime.diagnostics.some((diagnostic) => diagnostic.message.includes("Failed to load extension"))) {
			console.error(chalk.yellow(EXTENSION_LOAD_FAILURE_HINT));
		}
		process.exit(1);
	}
	time("createAgentSession");

	if (appMode !== "interactive" && !session.model) {
		console.error(chalk.red(modelFallbackMessage ?? formatNoModelsAvailableMessage()));
		process.exit(1);
	}

	const startupBenchmark = isTruthyEnvFlag(process.env.NYCODE_STARTUP_BENCHMARK);
	if (startupBenchmark && appMode !== "interactive") {
		console.error(chalk.red("Error: NYCODE_STARTUP_BENCHMARK only supports interactive mode"));
		process.exit(1);
	}

	// RPC refreshes catalogs here in the background; interactive mode starts its refresh after TUI initialization.
	if (!offlineMode && (appMode === "rpc" || appMode === "acp")) {
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 15_000);
		void modelRuntime
			.refresh({ signal: controller.signal })
			.catch(() => {})
			.finally(() => clearTimeout(timeout));
	}

	let bgDaemon: BgDaemonServer | undefined;
	const bgSessionFile = sessionManager.getSessionFile();
	if (process.env.NYCODE_BG_DAEMON === "1" && bgSessionFile) {
		bgDaemon = new BgDaemonServer({
			agentDir,
			id: process.env.NYCODE_BG_ID || undefined,
			name: parsed.name,
			sessionId: sessionManager.getSessionId(),
			sessionFile: bgSessionFile,
			cwd: sessionManager.getCwd(),
			version: VERSION,
			worktree: parseBgWorktreeEnv(process.env.NYCODE_BG_WORKTREE),
		});
		await bgDaemon.start();
	}

	try {
		if (appMode === "acp") {
			printTimings();
			await runAcpMode(runtime, {
				resourceLoaderOptions: cliResourceLoaderOptions,
				// Same decision as the CLI's own cwd, without a prompt: ACP has no terminal UI.
				resolveProjectTrust: (acpCwd, extensionsResult) =>
					resolveProjectTrusted({
						cwd: acpCwd,
						trustStore,
						trustOverride: parsed.projectTrustOverride,
						defaultProjectTrust: startupSettingsManager.getDefaultProjectTrust(),
						extensionsResult,
						projectTrustContext: createProjectTrustContext({
							cwd: acpCwd,
							mode: "acp",
							settingsManager: startupSettingsManager,
							hasUI: false,
						}),
					}),
			});
			await runtime.dispose();
			stopThemeWatcher();
			restoreStdout();
			return;
		}
		if (appMode === "rpc") {
			printTimings();
			await runRpcMode(runtime);
		} else if (appMode === "interactive") {
			announcePackageInstalls = false;
			const interactiveMode = new InteractiveMode(runtime, {
				migratedProviders,
				startupDiagnostics,
				// A fallback to another model is already in startupDiagnostics.
				modelFallbackMessage: startupDiagnostics.some((d) => d.message === modelFallbackMessage)
					? undefined
					: modelFallbackMessage,
				autoTrustOnReloadCwd,
				initialMessage,
				initialImages,
				initialMessages: parsed.messages,
				verbose: parsed.verbose,
				tuiMode: parsed.tuiMode,
				initialThemeSetting: parsed.useTheme,
				programResumeToken,
				programResumeFlags: parsed.resumeFlags,
			});
			if (startupBenchmark) {
				await interactiveMode.init();
				time("interactiveMode.init");
				process.stderr.write("NYCODE_STARTUP_BENCHMARK_READY\n");
				// Give the TUI's stdin handler a brief chance to consume terminal query replies
				// (Kitty keyboard protocol, device attributes, cell size) before restoring the terminal.
				await new Promise((resolve) => setTimeout(resolve, 150));
				interactiveMode.stop();
				await runtime.dispose();
				stopThemeWatcher();
				printTimings();
				if (process.stdout.writableLength > 0) {
					await new Promise<void>((resolve) => process.stdout.once("drain", resolve));
				}
				if (process.stderr.writableLength > 0) {
					await new Promise<void>((resolve) => process.stderr.once("drain", resolve));
				}
				return;
			}

			printTimings();
			await interactiveMode.run();
		} else {
			printTimings();
			const exitCode = await runPrintMode(runtime, {
				mode: toPrintOutputMode(appMode),
				outputFormat: parsed.outputFormat,
				jsonSchema: parsedJsonSchema,
				forwardSubagentText: parsed.forwardSubagentText,
				includeHookEvents: parsed.includeHookEvents,
				verbatimPrompts: parsed.verbatimPrompts,
				messages: parsed.messages,
				initialMessage,
				initialImages,
				outputLastMessage: parsed.outputLastMessage,
			});
			stopThemeWatcher();
			restoreStdout();
			if (exitCode !== 0) {
				process.exitCode = exitCode;
			}
			return;
		}
	} finally {
		await bgDaemon?.stop("Session exited", "exited");
	}
}
