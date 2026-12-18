import { theme } from "../../../modes/interactive/theme/instance/theme-instance.ts";
import type { Theme } from "../../../modes/interactive/theme/theme.ts";
import type { ExtensionUIContext } from "../types.ts";

/**
 * The UI of a session without one; a host with a partial UI spreads it and overrides what it has. Its dialogs are
 * compared by identity (core/permissions/gate.ts asks a UI whose select is this one with confirm): keep each one a
 * shared function, and a wrapper must pass them through unchanged (runner/ui-prompt-tracker.ts does for select,
 * confirm, input, editor and custom).
 */
export const noOpUIContext: ExtensionUIContext = {
	select: async () => undefined,
	confirm: async () => false,
	input: async () => undefined,
	notify: () => {},
	onTerminalInput: () => () => {},
	setStatus: () => {},
	setWorkingMessage: () => {},
	setWorkingVisible: () => {},
	setWorkingIndicator: () => {},
	setHiddenThinkingLabel: () => {},
	setWidget: () => {},
	setFooter: () => {},
	setHeader: () => {},
	setTitle: () => {},
	custom: async () => undefined,
	pasteToEditor: () => {},
	setEditorText: () => {},
	getEditorText: () => "",
	editor: async () => undefined,
	addAutocompleteProvider: () => {},
	setEditorComponent: () => {},
	getEditorComponent: () => undefined,
	get theme() {
		return theme;
	},
	getAllThemes: () => [],
	getTheme: () => undefined,
	setTheme: (_theme: string | Theme) => ({ success: false, error: "UI not available" }),
	getToolsExpanded: () => false,
	setToolsExpanded: () => {},
};
