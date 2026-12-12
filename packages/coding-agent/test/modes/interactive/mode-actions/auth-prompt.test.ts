import { setKeybindings } from "@nycode/tui";
import { describe, expect, it, vi } from "vitest";
import { KeybindingsManager } from "../../../../src/core/keybindings/keybindings.ts";
import type { LoginDialogComponent } from "../../../../src/modes/interactive/components/login/login-dialog.ts";
import type { InteractiveMode } from "../../../../src/modes/interactive/interactive-mode.ts";
import { authMethods } from "../../../../src/modes/interactive/mode-actions/auth.ts";
import { initTheme } from "../../../../src/modes/interactive/theme/theme.ts";

initTheme("dark");

describe("showAuthPrompt", () => {
	function fixture() {
		const dialog = { showPrompt: vi.fn(async () => "typed"), showManualInput: vi.fn(async () => "code") };
		const mode = { showAuthSelect: vi.fn() };
		const run = (prompt: Parameters<typeof authMethods.showAuthPrompt>[1]) =>
			authMethods.showAuthPrompt.call(
				mode as unknown as InteractiveMode,
				dialog as unknown as LoginDialogComponent,
				prompt,
				"provider",
			);
		return { dialog, run };
	}

	it("returns the typed answer when the login is not aborted", async () => {
		const { dialog, run } = fixture();
		await expect(run({ type: "text", message: "Name?", signal: new AbortController().signal })).resolves.toBe(
			"typed",
		);
		expect(dialog.showPrompt).toHaveBeenCalledOnce();
	});

	it("rejects an already aborted login without putting a prompt on screen", async () => {
		const { dialog, run } = fixture();
		// Red without the early check: showPrompt was called before the abort was noticed.
		await expect(run({ type: "secret", message: "Key?", signal: AbortSignal.abort() })).rejects.toThrow(
			"Login cancelled",
		);
		expect(dialog.showPrompt).not.toHaveBeenCalled();
		expect(dialog.showManualInput).not.toHaveBeenCalled();
	});
});

// BUG-AB: Esc aborts the dialog's signal before its prompt rejects, so the credential queue the login waits in rejects
// first with the signal's AbortError ("This operation was aborted"), not "Login cancelled". The cancel must go back to
// the method list, as cli/auth/auth-login.ts does, and not report a failed save.
describe("login dialog cancel", () => {
	function fixture(login: (dialog: LoginDialogComponent) => Promise<void>) {
		setKeybindings(new KeybindingsManager());
		const back = vi.fn();
		const showError = vi.fn();
		const mode = {
			session: { model: undefined },
			ui: { requestRender: vi.fn(), setFocus: vi.fn() },
			editor: {},
			editorContainer: { clear: vi.fn(), addChild: vi.fn() },
			showError,
			loginProvider: login,
			completeProviderAuthentication: vi.fn(async () => {}),
			offerRadiusMcpServer: vi.fn(),
		};
		return { mode: mode as unknown as InteractiveMode, back, showError };
	}
	const escThenQueueAbort = async (dialog: LoginDialogComponent): Promise<void> => {
		dialog.handleInput("\x1b");
		throw dialog.signal.reason;
	};

	it.each([
		"showApiKeyLoginDialog",
		"showLoginDialog",
	] as const)("%s: Esc goes back to the method list even when the login rejects with the AbortError", async (method) => {
		const { mode, back, showError } = fixture(escThenQueueAbort);
		await authMethods[method].call(mode, "openrouter", "OpenRouter", back);
		expect(showError).not.toHaveBeenCalled();
		expect(back).toHaveBeenCalledOnce();
	});

	it("a failure while the dialog is still open is reported and does not go back", async () => {
		const { mode, back, showError } = fixture(async () => {
			throw new Error("E2E-BAD-KEY");
		});
		await authMethods.showApiKeyLoginDialog.call(mode, "openrouter", "OpenRouter", back);
		expect(showError).toHaveBeenCalledWith("Failed to save API key for OpenRouter: E2E-BAD-KEY");
		expect(back).not.toHaveBeenCalled();
	});
});
