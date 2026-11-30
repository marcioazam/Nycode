/**
 * Fail-closed bridge between nycode extension UI prompts (`select`, `confirm`),
 * `core/permissions/gate.ts`, and `projectTrust` to ACP `session/request_permission`.
 *
 * Security invariants:
 * - Unsupported prompt methods (`input`, `editor`, `custom`) fail closed (never auto-allow).
 * - Untrusted projects NEVER silently inherit `trusted: true`; they must be explicitly approved.
 * - Transport close, cancel, unknown option IDs, or malformed responses always deny.
 */

import type {
	ExtensionUIContext,
	ExtensionUIDialogOptions,
	ExtensionWidgetOptions,
	WorkingIndicatorOptions,
} from "../../core/extensions/types.ts";
import { type Theme, theme } from "../interactive/theme/theme.ts";
import type { AcpPermissionBridgeOutcome, AcpPermissionOption } from "./protocol.ts";

export interface AcpPermissionRequestParams {
	readonly sessionId: string;
	readonly title: string;
	readonly message?: string;
	readonly options: readonly AcpPermissionOption[];
	readonly signal?: AbortSignal;
	readonly timeoutMs?: number;
}

export interface AcpPermissionClient {
	requestPermission(params: AcpPermissionRequestParams): Promise<AcpPermissionBridgeOutcome>;
}

/**
 * Parse a raw wire response from an ACP client to `session/request_permission`.
 * Fail-closed on cancellation, reject options, missing/unknown option IDs, or malformed shapes.
 */
export function parseAcpPermissionResponse(
	rawResult: unknown,
	options: readonly AcpPermissionOption[],
): AcpPermissionBridgeOutcome {
	if (typeof rawResult !== "object" || rawResult === null || Array.isArray(rawResult)) {
		return { kind: "denied", reason: "user_rejected" };
	}
	const result = rawResult as Record<string, unknown>;
	let selectedOptionId: string | undefined;

	if (typeof result.outcome === "object" && result.outcome !== null && !Array.isArray(result.outcome)) {
		const outcome = result.outcome as Record<string, unknown>;
		if (outcome.outcome === "cancelled" || outcome.cancelled === true) {
			return { kind: "denied", reason: "user_rejected" };
		}
		if (outcome.outcome === "selected" && typeof outcome.optionId === "string") {
			selectedOptionId = outcome.optionId;
		}
	} else if (typeof result.optionId === "string") {
		selectedOptionId = result.optionId;
	}

	if (!selectedOptionId) {
		return { kind: "denied", reason: "user_rejected" };
	}
	const matched = options.find((opt) => opt.optionId === selectedOptionId);
	if (!matched) {
		return { kind: "denied", reason: "user_rejected" };
	}
	if (matched.kind === "allow_once" || matched.kind === "allow_always") {
		return { kind: "allowed", optionId: matched.optionId };
	}
	return { kind: "denied", reason: "user_rejected" };
}

/**
 * Fail-closed project trust resolver for ACP sessions:
 * never auto-trusts untrusted repositories; asks the ACP client via `session/request_permission`.
 */
export async function resolveAcpProjectTrust(options: {
	readonly cwd: string;
	readonly sessionId: string;
	readonly client: AcpPermissionClient;
	readonly trustOverride?: boolean;
	readonly alreadyTrusted?: boolean;
}): Promise<{ readonly trusted: boolean; readonly outcome: AcpPermissionBridgeOutcome }> {
	if (options.trustOverride === true) {
		return { trusted: true, outcome: { kind: "allowed", optionId: "override_approve" } };
	}
	if (options.trustOverride === false) {
		return { trusted: false, outcome: { kind: "denied", reason: "user_rejected" } };
	}
	if (options.alreadyTrusted === true) {
		return { trusted: true, outcome: { kind: "allowed", optionId: "stored_trust" } };
	}

	const permOptions: AcpPermissionOption[] = [
		{ optionId: "trust_once", name: "Trust project for this session", kind: "allow_once" },
		{ optionId: "trust_always", name: "Always trust project", kind: "allow_always" },
		{ optionId: "reject_trust", name: "Do not trust", kind: "reject_once" },
	];
	const outcome = await options.client.requestPermission({
		sessionId: options.sessionId,
		title: `Trust project folder ${options.cwd}?`,
		message: "Project settings, extensions, and local agents will only load if you explicitly trust this folder.",
		options: permOptions,
	});
	return { trusted: outcome.kind === "allowed", outcome };
}

/**
 * Create an ExtensionUIContext that bridges `confirm` and `select` to ACP `session/request_permission`
 * and fails closed for unsupported interactive prompt methods (`input`, `editor`, `custom`).
 */
export function createAcpExtensionUIContext(options: {
	readonly getSessionId: () => string;
	readonly client: AcpPermissionClient;
	readonly onUnsupportedMethod?: (method: string) => void;
}): ExtensionUIContext {
	return {
		select: async (
			title: string,
			choices: string[],
			opts?: ExtensionUIDialogOptions,
		): Promise<string | undefined> => {
			if (opts?.signal?.aborted || choices.length === 0) return undefined;
			const permOptions: AcpPermissionOption[] = [
				...choices.map(
					(choice, index): AcpPermissionOption => ({
						optionId: `select:${index}`,
						name: choice,
						kind: "allow_once",
					}),
				),
				{ optionId: "select:cancel", name: "Cancel", kind: "reject_once" },
			];
			const outcome = await options.client.requestPermission({
				sessionId: options.getSessionId(),
				title,
				options: permOptions,
				signal: opts?.signal,
				timeoutMs: opts?.timeout,
			});
			if (outcome.kind !== "allowed") return undefined;
			const indexText = outcome.optionId.startsWith("select:") ? outcome.optionId.slice("select:".length) : "";
			const idx = Number(indexText);
			return Number.isInteger(idx) && idx >= 0 && idx < choices.length ? choices[idx] : undefined;
		},

		confirm: async (title: string, message: string, opts?: ExtensionUIDialogOptions): Promise<boolean> => {
			if (opts?.signal?.aborted) return false;
			const permOptions: AcpPermissionOption[] = [
				{ optionId: "allow_once", name: "Allow", kind: "allow_once" },
				{ optionId: "reject_once", name: "Deny", kind: "reject_once" },
			];
			const outcome = await options.client.requestPermission({
				sessionId: options.getSessionId(),
				title,
				message,
				options: permOptions,
				signal: opts?.signal,
				timeoutMs: opts?.timeout,
			});
			return outcome.kind === "allowed";
		},

		input: async (): Promise<string | undefined> => {
			options.onUnsupportedMethod?.("input");
			return undefined;
		},

		editor: async (): Promise<string | undefined> => {
			options.onUnsupportedMethod?.("editor");
			return undefined;
		},

		custom: async () => {
			options.onUnsupportedMethod?.("custom");
			return undefined as never;
		},

		notify(_message: string, _type?: "info" | "warning" | "error"): void {
			// Diagnostics stay off stdout; ACP clients track structured updates instead.
		},

		onTerminalInput(): () => void {
			return () => {};
		},

		setStatus(_key: string, _text: string | undefined): void {},
		setWorkingMessage(_message?: string): void {},
		setWorkingVisible(_visible: boolean): void {},
		setWorkingIndicator(_options?: WorkingIndicatorOptions): void {},
		setHiddenThinkingLabel(_label?: string): void {},
		setWidget(_key: string, _content: unknown, _options?: ExtensionWidgetOptions): void {},
		setFooter(_factory: unknown): void {},
		setHeader(_factory: unknown): void {},
		setTitle(_title: string): void {},
		pasteToEditor(_text: string): void {},
		setEditorText(_text: string): void {},
		getEditorText(): string {
			return "";
		},
		addAutocompleteProvider(): void {},
		setEditorComponent(): void {},
		getEditorComponent() {
			return undefined;
		},
		get theme(): Theme {
			return theme;
		},
		getAllThemes() {
			return [];
		},
		getTheme(_name: string) {
			return undefined;
		},
		setTheme(_theme: string | Theme) {
			return { success: false, error: "Theme switching not supported in ACP mode" };
		},
		getToolsExpanded(): boolean {
			return false;
		},
		setToolsExpanded(_expanded: boolean): void {},
	};
}
