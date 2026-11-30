/**
 * Codemode source format: JavaScript, optionally preceded by one options line.
 *
 * ```js
 * // @options: {"max_output_tokens": 2000, "timeout_ms": 30000}
 * const text = await tools.read({ path: "package.json" });
 * text(JSON.parse(text).name);
 * ```
 */

export const CODEMODE_OPTIONS_PREFIX = "// @options:";

const SUPPORTED_FIELDS = ["max_output_tokens", "timeout_ms"] as const;
const SUPPORTED_FIELDS_TEXT = "`max_output_tokens` and `timeout_ms`";
/** Largest delay `setTimeout` supports, which bounds `timeout_ms`. */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Lark grammar for providers with grammar-constrained tool input. It only fixes the shape of the
 * options line; the options JSON and the code are checked by {@link parseCodemodeSource}.
 */
export const CODEMODE_SOURCE_GRAMMAR = String.raw`
start: options_source | plain_source
options_source: OPTIONS_LINE NEWLINE SOURCE
plain_source: SOURCE

OPTIONS_LINE: /[ \t]*\/\/ @options:[^\r\n]*/
NEWLINE: /\r?\n/
SOURCE: /[\s\S]+/
`;

export interface CodemodeSourceOptions {
	/** Token budget for the script's output. */
	maxOutputTokens?: number;
	/** Hard deadline for the whole script in milliseconds, including tool calls. */
	timeoutMs?: number;
}

export interface ParsedCodemodeSource {
	/** The script with the options line replaced by an empty line, so line numbers are unchanged. */
	code: string;
	options: CodemodeSourceOptions;
}

export class CodemodeSourceError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "CodemodeSourceError";
	}
}

function isSafeInteger(value: unknown): value is number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseOptions(directive: string): CodemodeSourceOptions {
	if (directive === "") {
		throw new CodemodeSourceError(`@options must be a JSON object with supported fields ${SUPPORTED_FIELDS_TEXT}`);
	}
	let value: unknown;
	try {
		value = JSON.parse(directive);
	} catch (error) {
		throw new CodemodeSourceError(
			`@options must be valid JSON with supported fields ${SUPPORTED_FIELDS_TEXT}: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		throw new CodemodeSourceError(`@options must be a JSON object with supported fields ${SUPPORTED_FIELDS_TEXT}`);
	}
	const fields = value as Record<string, unknown>;
	for (const key of Object.keys(fields)) {
		if (!(SUPPORTED_FIELDS as readonly string[]).includes(key)) {
			throw new CodemodeSourceError(`@options only supports ${SUPPORTED_FIELDS_TEXT}; got \`${key}\``);
		}
	}
	const options: CodemodeSourceOptions = {};
	const { max_output_tokens, timeout_ms } = fields;
	if (max_output_tokens !== undefined) {
		if (!isSafeInteger(max_output_tokens)) {
			throw new CodemodeSourceError("@options field `max_output_tokens` must be a non-negative safe integer");
		}
		options.maxOutputTokens = max_output_tokens;
	}
	if (timeout_ms !== undefined) {
		if (!isSafeInteger(timeout_ms) || timeout_ms === 0 || timeout_ms > MAX_TIMEOUT_MS) {
			throw new CodemodeSourceError(
				`@options field \`timeout_ms\` must be a positive integer up to ${MAX_TIMEOUT_MS}`,
			);
		}
		options.timeoutMs = timeout_ms;
	}
	return options;
}

/**
 * Split an optional first-line `// @options: {...}` from the script. Throws
 * {@link CodemodeSourceError} for empty input, invalid options, and an options line that is not the
 * first line, which would otherwise be ignored without notice.
 */
export function parseCodemodeSource(input: string): ParsedCodemodeSource {
	if (input.trim() === "") {
		throw new CodemodeSourceError(
			'Expected JavaScript source text (non-empty). Provide JS only, optionally with a first line `// @options: {"max_output_tokens": 1000}`.',
		);
	}
	const lines = input.split("\n");
	const misplaced = lines.findIndex(
		(line, index) => index > 0 && line.trimStart().startsWith(CODEMODE_OPTIONS_PREFIX),
	);
	if (misplaced !== -1) {
		throw new CodemodeSourceError(
			`The ${CODEMODE_OPTIONS_PREFIX} line must be the first line of the input; found one on line ${misplaced + 1}`,
		);
	}
	const newline = input.indexOf("\n");
	const firstLine = lines[0].replace(/\r$/, "");
	const trimmed = firstLine.trimStart();
	if (!trimmed.startsWith(CODEMODE_OPTIONS_PREFIX)) return { code: input, options: {} };
	const code = newline === -1 ? "" : input.slice(newline);
	if (code.trim() === "") {
		throw new CodemodeSourceError("The @options line must be followed by JavaScript source on subsequent lines");
	}
	return { code, options: parseOptions(trimmed.slice(CODEMODE_OPTIONS_PREFIX.length).trim()) };
}

export type PreflightResult =
	| { readonly kind: "ok" }
	| { readonly kind: "syntax_error"; readonly line: number; readonly column: number; readonly message: string }
	| { readonly kind: "missing_payload_key"; readonly key: string };

const AsyncFunctionCtor = Object.getPrototypeOf(async () => {}).constructor as new (
	...args: string[]
) => (...args: unknown[]) => Promise<unknown>;

/** Extract line/column from a SyntaxError or return (1, 1). */
function parseSyntaxErrorLocation(error: unknown, code: string): { line: number; column: number; message: string } {
	const message = error instanceof Error ? error.message : String(error);
	const stack = error instanceof Error ? (error.stack ?? "") : "";
	const match = /<anonymous>:(\d+):(\d+)/.exec(stack);
	if (match) {
		// V8 wraps `new AsyncFunction(...)` with a 2-line header.
		const rawLine = Number(match[1]);
		const column = Math.max(1, Number(match[2]));
		const lineCount = code.split("\n").length;
		const adjusted = Math.max(1, Math.min(lineCount, rawLine - 2));
		return { line: adjusted, column, message };
	}
	return { line: 1, column: 1, message };
}

/**
 * Lexically scan JS source (skipping comments and string literals) for `payloads.<ident>`
 * and `payloads["<key>"]` / `payloads['<key>']` reads.
 */
function findReferencedPayloadKeys(code: string): string[] {
	const keys: string[] = [];
	const len = code.length;
	let i = 0;

	const isIdentStart = (ch: string): boolean => /[A-Za-z_$]/.test(ch);
	const isIdentPart = (ch: string): boolean => /[A-Za-z0-9_$]/.test(ch);
	const skipWs = (idx: number): number => {
		let p = idx;
		while (p < len && /\s/.test(code[p]!)) p++;
		return p;
	};
	const prevNonWsChar = (idx: number): string => {
		let p = idx - 1;
		while (p >= 0 && /\s/.test(code[p]!)) p--;
		return p >= 0 ? code[p]! : "";
	};

	while (i < len) {
		const ch = code[i]!;
		// Line comment
		if (ch === "/" && code[i + 1] === "/") {
			i += 2;
			while (i < len && code[i] !== "\n") i++;
			continue;
		}
		// Block comment
		if (ch === "/" && code[i + 1] === "*") {
			i += 2;
			while (i < len && !(code[i] === "*" && code[i + 1] === "/")) i++;
			i += 2;
			continue;
		}
		// Single/double-quoted string
		if (ch === "'" || ch === '"') {
			const quote = ch;
			i++;
			while (i < len && code[i] !== quote) {
				if (code[i] === "\\") i += 2;
				else i++;
			}
			i++;
			continue;
		}
		// Template literal (scan outside expressions; expressions inside ${...} are scanned normally)
		if (ch === "`") {
			i++;
			while (i < len && code[i] !== "`") {
				if (code[i] === "\\") {
					i += 2;
				} else if (code[i] === "$" && code[i + 1] === "{") {
					// Scan embedded expression recursively up to matching `}`
					i += 2;
					let depth = 1;
					const exprStart = i;
					while (i < len && depth > 0) {
						const c = code[i]!;
						if (c === "'" || c === '"') {
							const q = c;
							i++;
							while (i < len && code[i] !== q) i += code[i] === "\\" ? 2 : 1;
							i++;
							continue;
						}
						if (c === "{") depth++;
						else if (c === "}") depth--;
						if (depth > 0) i++;
					}
					keys.push(...findReferencedPayloadKeys(code.slice(exprStart, i)));
					i++; // consume `}`
				} else {
					i++;
				}
			}
			i++;
			continue;
		}
		// Identifier
		if (isIdentStart(ch)) {
			const start = i;
			i++;
			while (i < len && isIdentPart(code[i]!)) i++;
			const word = code.slice(start, i);
			if (word !== "payloads") continue;
			// Ignore property access on another object like `foo.payloads.bar`
			if (prevNonWsChar(start) === ".") continue;

			const after = skipWs(i);
			if (code[after] === ".") {
				const propStart = skipWs(after + 1);
				if (propStart < len && isIdentStart(code[propStart]!)) {
					let propEnd = propStart + 1;
					while (propEnd < len && isIdentPart(code[propEnd]!)) propEnd++;
					keys.push(code.slice(propStart, propEnd));
					i = propEnd;
					continue;
				}
			} else if (code[after] === "[") {
				const quoteIdx = skipWs(after + 1);
				const quote = code[quoteIdx];
				if (quote === '"' || quote === "'") {
					let end = quoteIdx + 1;
					let literal = "";
					let closed = false;
					while (end < len) {
						const c = code[end]!;
						if (c === "\\") {
							if (end + 1 < len) literal += code[end + 1]!;
							end += 2;
							continue;
						}
						if (c === quote) {
							closed = true;
							end++;
							break;
						}
						literal += c;
						end++;
					}
					if (closed && code[skipWs(end)] === "]") {
						keys.push(literal);
						i = skipWs(end) + 1;
						continue;
					}
				}
			}
			continue;
		}
		i++;
	}
	return keys;
}

/**
 * Lightweight static preflight for codemode scripts before instantiating QuickJS:
 * validates `@options`, async function-body syntax (without executing code), and checks that
 * every literal `payloads.<key>` / `payloads["<key>"]` reference exists in `payloadKeys`.
 */
export function preflightCodemodeSource(input: string, payloadKeys: readonly string[] = []): PreflightResult {
	let parsed: ParsedCodemodeSource;
	try {
		parsed = parseCodemodeSource(input);
	} catch (error) {
		return {
			kind: "syntax_error",
			line: 1,
			column: 1,
			message: error instanceof Error ? error.message : String(error),
		};
	}

	try {
		// Parse syntax only; never execute the returned function.
		new AsyncFunctionCtor("tools", "console", "payloads", parsed.code);
	} catch (error) {
		const loc = parseSyntaxErrorLocation(error, parsed.code);
		return {
			kind: "syntax_error",
			line: loc.line,
			column: loc.column,
			message: loc.message,
		};
	}

	const available = new Set(payloadKeys);
	for (const key of findReferencedPayloadKeys(parsed.code)) {
		if (!available.has(key)) {
			return { kind: "missing_payload_key", key };
		}
	}

	return { kind: "ok" };
}

/**
 * Prefix a parsed codemode script with a frozen, null-prototype `payloads` map (and non-writable
 * `globalThis.payloads`) on line 1 so line numbers stay unchanged and strings with quotes,
 * backticks, or backslashes pass safely out-of-band into QuickJS WASM.
 */
export function wrapCodemodeSourceWithPayloads(
	code: string,
	payloads: Readonly<Record<string, string>> | undefined,
): string {
	const json = JSON.stringify(payloads ?? {})
		.replaceAll("\u2028", "\\u2028")
		.replaceAll("\u2029", "\\u2029");
	const literal = JSON.stringify(json);
	const prelude = `const payloads = Object.freeze(Object.assign(Object.create(null), JSON.parse(${literal}))); Object.defineProperty(globalThis, "payloads", { value: payloads, enumerable: true, writable: false, configurable: false }); `;
	return `${prelude}${code}`;
}
