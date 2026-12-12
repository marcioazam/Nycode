// Core TUI interfaces and classes

export { Marked, type Token } from "marked";
// nycode: K10 public hooks for built-in extensions (scroll snapshot, selection state, raw input observer, link schemes)
export {
	getPrimaryScrollSnapshot,
	handleLinkScheme,
	isSelectionPressActive,
	observeTerminalInput,
	type PrimaryScrollSnapshot,
	replaceScrollToEndIndicator,
} from "./alt-screen/public-hooks.ts";
export { TuiAltScreen, type TuiAltScreenOptions } from "./alt-screen/tui-alt-screen.ts";
export type { WheelScrollLines } from "./alt-screen/wheel-scroll.ts";
// Utilities
export {
	getOsc8LinkAtColumn,
	replaceControlCharacters,
	sliceByColumn,
	stripTerminalSequences,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "./ansi-text/ansi-text.ts";
// Autocomplete support
export { CombinedAutocompleteProvider } from "./autocomplete/autocomplete.ts";
export type {
	AutocompleteItem,
	AutocompleteProvider,
	AutocompleteSuggestions,
	SlashCommand,
} from "./autocomplete/autocomplete-types.ts";
// Fuzzy matching
export { fuzzyFilter, fuzzyMatch } from "./autocomplete/fuzzy.ts";
// Colors and styling
export {
	backgroundAnsi,
	type Color,
	colorToHex,
	colorToOkhsl,
	colorToOklch,
	colorToRgb,
	foregroundAnsi,
	indexedColor,
	mixColors,
	type OkhslChannels,
	okhslColor,
	oklchColor,
	parseColor,
	rgbColor,
	styleText,
	styleTextWithAnsi,
	type TerminalColorMode,
	type TextAttributes,
} from "./color/colors.ts";
export { oklabToOkhslLightness } from "./color/oklab.ts";
// Terminal colors
export {
	parseTerminalColorSchemeReport,
	type RgbColor,
	type TerminalColors,
} from "./color/terminal-colors.ts";
// Components
export { Box } from "./components/box.ts";
export { CancellableLoader } from "./components/cancellable-loader.ts";
export { Loader } from "./components/loader.ts";
export { MouseRegion } from "./components/mouse-region.ts";
export { Spacer } from "./components/spacer.ts";
export { Text } from "./components/text.ts";
export { TruncatedText } from "./components/truncated-text.ts";
export { Editor, type EditorOptions, type EditorTheme } from "./editor/editor.ts";
// Editor component interface (for custom editors)
export type { EditorComponent } from "./editor/editor-component.ts";
export {
	Image,
	type ImageOptions,
	type ImageTheme,
	type ImageTranscoder,
	setImageTranscoder,
} from "./image/image.ts";
// Terminal image support
// nycode: K15 isImageLine for built-in extensions (chat-margin keeps image lines out of its text insets)
export {
	detectCapabilities,
	getCapabilities,
	getImageDimensions,
	getTerminalColorMode,
	hyperlink,
	type ImageDimensions,
	imageFallback,
	isImageLine,
	resetCapabilitiesCache,
	setCapabilities,
	setCapabilityOverrides,
	type TerminalCapabilities,
} from "./image/terminal-image.ts";
export { Key, type KeyId } from "./keyboard/key-ids.ts";
export { matchesKey } from "./keyboard/key-matching.ts";
export { parseKey } from "./keyboard/key-parsing.ts";
// Keybindings
export {
	getKeybindings,
	getSelectPageIndex,
	type Keybinding,
	type KeybindingDefinitions,
	type Keybindings,
	type KeybindingsConfig,
	KeybindingsManager,
	setKeybindings,
	TUI_KEYBINDINGS,
} from "./keyboard/keybindings.ts";
// Keyboard input handling
export {
	decodeKittyPrintable,
	decodePrintableKey,
	isKeyRelease,
} from "./keyboard/protocol/kitty-protocol.ts";
export { HStack } from "./layout/h-stack.ts";
export {
	ScrollView,
	type ScrollViewScrollbar,
} from "./layout/scroll-view.ts";
export { VStack } from "./layout/v-stack.ts";
export { Input } from "./line-editing/input.ts";
// LaTeX rendering
export { renderLatex } from "./markdown/latex/render-latex.ts";
export { Markdown } from "./markdown/markdown.ts";
export type { DefaultTextStyle, MarkdownOptions, MarkdownTheme } from "./markdown/markdown-types.ts";
// Native platform integration
export { getNativeClipboard, type NativeClipboard } from "./native-platform.ts";
// Program resume reporting (OSC 7577)
export {
	formatProgramResume,
	formatProgramResumeClear,
	type ProgramResumeCommand,
	takeProgramResumeToken,
} from "./program-resume.ts";
export {
	type SelectItem,
	SelectList,
	type SelectListLayoutOptions,
	type SelectListTheme,
} from "./selection-lists/select-list.ts";
export { type SettingItem, SettingsList, type SettingsListTheme } from "./selection-lists/settings-list.ts";
// Program status reporting (OSC 7501)
export type { ProgramStatus } from "./terminal/program-status.ts";
// Input buffering for batch splitting
// Terminal interface and implementations
export { ProcessTerminal, type Terminal } from "./terminal/terminal.ts";
export {
	type Component,
	CURSOR_MARKER,
	type Focusable,
	renderFakeCursor,
} from "./tui/component.ts";
export { Container } from "./tui/container.ts";
export type { TuiMouseEvent, TuiMouseEventResult } from "./tui/mouse-events.ts";
export type {
	OverlayAnchor,
	OverlayHandle,
	OverlayOptions,
} from "./tui/overlay/overlay-types.ts";
export { isViewportTUI, type TUI } from "./tui/tui.ts";
export { TuiMainScreen, type TuiMainScreenRenderState } from "./tui/tui-main-screen.ts";
