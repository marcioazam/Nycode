// Public types and cell flags of the libghostty-vt bindings: what the emulator parses and draws, and what input it encodes.

/** Cell flags in `Cell.flags`. */
export const BOLD = 1;
export const ITALIC = 2;
export const FAINT = 4;
export const UNDERLINE = 8;
export const STRIKETHROUGH = 16;
export const INVERSE = 32;
export const INVISIBLE = 64;
export const OVERLINE = 256;

/** One cell of a rendered row; colors are 0xRRGGBB, or -1 for the terminal's default. */
export interface Cell {
	text: string;
	/** Columns it covers: 2 for a wide character, 0 for the column after one (draw nothing). */
	width: 0 | 1 | 2;
	fg: number;
	bg: number;
	flags: number;
}

/** What changed on the screen since the last frame (`VtTerminal.frame`). */
export interface Frame {
	/** none: nothing changed; partial: only `rows` changed; full: `rows` holds every row. */
	dirty: "none" | "partial" | "full";
	cols: number;
	rows: number;
	foreground: number;
	background: number;
	/** The cursor, when it is visible in the viewport. */
	cursor?: {
		x: number;
		y: number;
		style: "bar" | "block" | "underline" | "hollow";
		blinking: boolean;
		color?: number;
	};
	/** Changed rows, top to bottom, by viewport row; `wrapped`: soft-wrapped, its line continues on the next row. */
	changed: { y: number; cells: Cell[]; wrapped: boolean }[];
}

/** A key press, as `VtTerminal.encodeKey` encodes it. */
export interface KeyInput {
	/** `KeyboardEvent.code`: the physical key. */
	code: string;
	/** `KeyboardEvent.key`: the character for the layout, before Ctrl/Alt change it. */
	key: string;
	shift?: boolean;
	ctrl?: boolean;
	alt?: boolean;
	meta?: boolean;
	repeat?: boolean;
}

/** A terminal's default colours, 0xRRGGBB. */
export interface Colors {
	foreground: number;
	background: number;
	cursor?: number;
}

/** How a terminal starts (`Ghostty.terminal`). */
export interface TerminalOptions {
	cols: number;
	rows: number;
	/** Lines of scrollback kept. */
	scrollback: number;
	colors?: Colors;
	/** Answers the terminal sends to the program (device attributes, cursor position reports, ...). */
	onReply?: (bytes: Uint8Array) => void;
	/** Whether the terminal is light or dark, for programs that ask (CSI ? 996 n); unanswered when undefined. */
	colorScheme?: () => "light" | "dark" | undefined;
}

/**
 * A mouse event at a position in pixels of the terminal's content area: a button press or release (the wheel is
 * buttons that are only pressed), or motion with `button` held, or none.
 */
export interface MouseInput {
	action: "press" | "release" | "motion";
	button?: "left" | "middle" | "right" | "wheelUp" | "wheelDown";
	x: number;
	y: number;
	/** The content area and its cells, in pixels. */
	width: number;
	height: number;
	cellWidth: number;
	cellHeight: number;
	shift?: boolean;
	ctrl?: boolean;
	alt?: boolean;
}
