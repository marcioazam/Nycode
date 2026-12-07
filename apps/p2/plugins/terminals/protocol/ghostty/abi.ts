// The libghostty-vt C ABI: enum values of the C API, struct layouts from ghostty_type_json(), and helpers to call
// through the wasm32 ABI (pointers and size_t are 32-bit, structs passed by value travel as pointers).

export type Fn = (...args: (number | bigint)[]) => number;
/** `types` of ghostty_type_json(): structs have `fields`, packed bit sets (style flags) have `bits`. */
export type Layout = Record<
	string,
	{
		size: number;
		fields?: Record<string, { offset: number; size: number }>;
		bits?: Record<string, { lsb: number; width: number }>;
	}
>;

export const SUCCESS = 0;
export const OUT_OF_SPACE = -3;

// GhosttySysOption
export const SYS_LOG = 3;
// GhosttyTerminalOption
export const OPT_WRITE_PTY = 2;
export const OPT_COLOR_SCHEME = 8;
export const OPT_COLOR_FOREGROUND = 12;
export const OPT_COLOR_BACKGROUND = 13;
export const OPT_COLOR_CURSOR = 14;
export const OPT_SCROLLBACK_MAX_BYTES = 28;
export const OPT_SCROLLBACK_MAX_LINES = 29;
// GhosttyTerminalData
export const DATA_ACTIVE_SCREEN = 6;
export const DATA_MOUSE_TRACKING = 11;
export const DATA_SCROLLBAR = 9;
export const DATA_TITLE = 12;
export const DATA_MODE = 37;
// GhosttyRenderStateData
export const RENDER_DIRTY = 3;
export const RENDER_ROW_ITERATOR = 4;
export const RENDER_CURSOR = 18;
export const RENDER_COLORS = 19;
// GhosttyRenderStateRowData
export const ROW_DIRTY = 1;
export const ROW_RAW = 2;
export const ROW_CELLS = 3;
// GhosttyRowData
export const ROW_DATA_WRAP = 1;
// GhosttyRenderStateRowCellsData
export const CELL_RAW = 1;
export const CELL_STYLE = 2;
export const CELL_BG = 5;
export const CELL_FG = 6;
export const CELL_HAS_STYLING = 8;
export const CELL_GRAPHEMES_UTF8 = 9;
// GhosttyFormatterOption, GhosttyFormatterFormat
export const FORMATTER_EMIT = 1;
export const FORMATTER_UNWRAP = 2;
export const FORMATTER_TRIM = 3;
export const FORMATTER_EXTRAS = 5;
export const FORMAT_PLAIN = 0;
export const FORMAT_VT = 1;
// GhosttyMouseEncoderOption
export const MOUSE_SIZE = 3;
export const MOUSE_ANY_BUTTON_PRESSED = 4;
export const MOUSE_TRACK_LAST_CELL = 5;
// GhosttyCellData, GhosttyCellWide
export const CELL_DATA_WIDE = 3;
export const CELL_WIDE = 1;
/** Bytes of UTF-8 a cell's text gets before it needs a larger buffer. */
export const GRAPHEME_BYTES = 128;
/** SIZE_MAX on wasm32: no limit. */
export const UNLIMITED = 0xffff_ffff;

/**
 * A module that imports `env.f` with `params` i32 parameters (and an i32 result when `result`) and exports it as a
 * WebAssembly function, which unlike a JavaScript function can go into the function table C callbacks are called
 * through.
 */
export function callback(
	params: number,
	result: boolean,
	target: (...args: number[]) => number | undefined,
): WebAssembly.ExportValue {
	const bytes = new Uint8Array([
		0x00,
		0x61,
		0x73,
		0x6d,
		0x01,
		0x00,
		0x00,
		0x00,
		// type section: one function type (i32 × params) -> (i32 when result)
		0x01,
		4 + params + (result ? 1 : 0),
		0x01,
		0x60,
		params,
		...new Array<number>(params).fill(0x7f),
		...(result ? [0x01, 0x7f] : [0x00]),
		// import section: env.f of type 0
		0x02,
		0x09,
		0x01,
		0x03,
		0x65,
		0x6e,
		0x76,
		0x01,
		0x66,
		0x00,
		0x00,
		// export section: f = function 0
		0x07,
		0x05,
		0x01,
		0x01,
		0x66,
		0x00,
		0x00,
	]);
	const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: { f: target } });
	return instance.exports.f as WebAssembly.ExportValue;
}

export const utf8 = new TextDecoder();

export const rgb = (view: DataView, offset: number) =>
	(view.getUint8(offset) << 16) | (view.getUint8(offset + 1) << 8) | view.getUint8(offset + 2);
