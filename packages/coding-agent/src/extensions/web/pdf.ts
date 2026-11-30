/**
 * Pure-TypeScript local PDF text extractor (zero external dependencies; uses `node:zlib` only).
 *
 * Decodes uncompressed and `/FlateDecode` PDF content streams and extracts text from `BT...ET`
 * blocks (`Tj`, `TJ`, `'`, `"`, literal strings with escapes/octal/nested parens, and hex /
 * UTF-16BE strings).
 */

import { inflateRawSync, inflateSync } from "node:zlib";

export interface ExtractedPdfDocument {
	readonly kind: "pdf-text";
	readonly pages: number;
	readonly text: string;
}

const MAX_INFLATED_STREAM_BYTES = 16 * 1024 * 1024;
const TEXT_KERNING_SPACE_THRESHOLD = -120;

type PdfOperand =
	| { readonly kind: "string"; readonly value: string }
	| { readonly kind: "number"; readonly value: number }
	| { readonly kind: "array"; readonly items: readonly PdfOperand[] }
	| { readonly kind: "other" };

function decodeUtf16Be(bytes: Uint8Array): string {
	let out = "";
	for (let i = 0; i + 1 < bytes.length; i += 2) {
		const codeUnit = (bytes[i] << 8) | bytes[i + 1];
		out += String.fromCharCode(codeUnit);
	}
	return out;
}

function decodeHexBytes(hex: string): string {
	const cleaned = hex.replace(/\s+/g, "");
	if (cleaned.length === 0) return "";
	const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
	const bytes = new Uint8Array(padded.length / 2);
	for (let i = 0; i < bytes.length; i++) {
		const byte = Number.parseInt(padded.slice(i * 2, i * 2 + 2), 16);
		bytes[i] = Number.isNaN(byte) ? 0x20 : byte;
	}
	// UTF-16BE with BOM (0xFE 0xFF).
	if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
		return decodeUtf16Be(bytes.subarray(2));
	}
	// Heuristic for BOM-less UTF-16BE (common for ASCII/Latin text encoded in Identity-H CID fonts).
	if (bytes.length >= 4 && bytes.length % 2 === 0) {
		let zeroHighCount = 0;
		for (let i = 0; i < bytes.length; i += 2) {
			if (bytes[i] === 0x00 && bytes[i + 1] >= 0x20 && bytes[i + 1] <= 0x7e) zeroHighCount++;
		}
		if (zeroHighCount * 2 >= bytes.length / 2) {
			return decodeUtf16Be(bytes);
		}
	}
	let out = "";
	for (let i = 0; i < bytes.length; i++) {
		out += String.fromCharCode(bytes[i]);
	}
	return out;
}

function parseLiteralString(stream: string, start: number): { value: string; next: number } {
	let i = start + 1; // skip opening '('
	let depth = 1;
	let out = "";
	while (i < stream.length && depth > 0) {
		const ch = stream[i];
		if (ch === "\\") {
			i++;
			if (i >= stream.length) break;
			const esc = stream[i];
			if (esc === "n") {
				out += "\n";
				i++;
			} else if (esc === "r") {
				out += "\r";
				i++;
			} else if (esc === "t") {
				out += "\t";
				i++;
			} else if (esc === "b") {
				out += "\b";
				i++;
			} else if (esc === "f") {
				out += "\f";
				i++;
			} else if (esc === "(" || esc === ")" || esc === "\\") {
				out += esc;
				i++;
			} else if (esc === "\r") {
				i += stream[i + 1] === "\n" ? 2 : 1;
			} else if (esc === "\n") {
				i++;
			} else if (esc >= "0" && esc <= "7") {
				let oct = esc;
				i++;
				for (let d = 0; d < 2 && i < stream.length && stream[i] >= "0" && stream[i] <= "7"; d++) {
					oct += stream[i];
					i++;
				}
				out += String.fromCharCode(Number.parseInt(oct, 8) & 0xff);
			} else {
				out += esc;
				i++;
			}
		} else if (ch === "(") {
			depth++;
			out += ch;
			i++;
		} else if (ch === ")") {
			depth--;
			if (depth > 0) out += ch;
			i++;
		} else {
			out += ch;
			i++;
		}
	}
	// Decode UTF-16BE literal string if prefixed with BOM (\xFE\xFF).
	if (out.length >= 2 && out.charCodeAt(0) === 0xfe && out.charCodeAt(1) === 0xff) {
		const raw = new Uint8Array(out.length - 2);
		for (let k = 2; k < out.length; k++) raw[k - 2] = out.charCodeAt(k) & 0xff;
		return { value: decodeUtf16Be(raw), next: i };
	}
	return { value: out, next: i };
}

function isDelimiterOrSpace(ch: string): boolean {
	return (
		ch === " " ||
		ch === "\t" ||
		ch === "\r" ||
		ch === "\n" ||
		ch === "\f" ||
		ch === "\0" ||
		ch === "(" ||
		ch === ")" ||
		ch === "<" ||
		ch === ">" ||
		ch === "[" ||
		ch === "]" ||
		ch === "{" ||
		ch === "}" ||
		ch === "/" ||
		ch === "%"
	);
}

function skipWhitespaceAndComments(stream: string, index: number): number {
	let i = index;
	while (i < stream.length) {
		const ch = stream[i];
		if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n" || ch === "\f" || ch === "\0") {
			i++;
		} else if (ch === "%") {
			while (i < stream.length && stream[i] !== "\n" && stream[i] !== "\r") i++;
		} else {
			break;
		}
	}
	return i;
}

function parseArray(stream: string, start: number): { items: PdfOperand[]; next: number } {
	let i = start + 1; // skip '['
	const items: PdfOperand[] = [];
	while (i < stream.length) {
		i = skipWhitespaceAndComments(stream, i);
		if (i >= stream.length) break;
		const ch = stream[i];
		if (ch === "]") {
			i++;
			break;
		}
		if (ch === "(") {
			const parsed = parseLiteralString(stream, i);
			items.push({ kind: "string", value: parsed.value });
			i = parsed.next;
		} else if (ch === "<" && stream[i + 1] !== "<") {
			const end = stream.indexOf(">", i + 1);
			if (end === -1) break;
			items.push({ kind: "string", value: decodeHexBytes(stream.slice(i + 1, end)) });
			i = end + 1;
		} else {
			const tokStart = i;
			while (i < stream.length && !isDelimiterOrSpace(stream[i])) i++;
			if (i === tokStart) {
				i++;
				continue;
			}
			const token = stream.slice(tokStart, i);
			const num = Number(token);
			if (Number.isFinite(num)) items.push({ kind: "number", value: num });
			else items.push({ kind: "other" });
		}
	}
	return { items, next: i };
}

function extractTextFromContentStream(content: string): string {
	const chunks: string[] = [];
	let i = 0;
	let inText = false;
	const operands: PdfOperand[] = [];

	const pushLineBreak = () => {
		if (chunks.length > 0 && !chunks[chunks.length - 1].endsWith("\n")) {
			chunks.push("\n");
		}
	};

	while (i < content.length) {
		i = skipWhitespaceAndComments(content, i);
		if (i >= content.length) break;
		const ch = content[i];

		if (ch === "(") {
			const parsed = parseLiteralString(content, i);
			if (inText) operands.push({ kind: "string", value: parsed.value });
			i = parsed.next;
			continue;
		}
		if (ch === "<") {
			if (content[i + 1] === "<") {
				i += 2;
				continue;
			}
			const end = content.indexOf(">", i + 1);
			if (end === -1) break;
			if (inText) {
				operands.push({ kind: "string", value: decodeHexBytes(content.slice(i + 1, end)) });
			}
			i = end + 1;
			continue;
		}
		if (ch === ">" && content[i + 1] === ">") {
			i += 2;
			continue;
		}
		if (ch === "[") {
			const parsed = parseArray(content, i);
			if (inText) operands.push({ kind: "array", items: parsed.items });
			i = parsed.next;
			continue;
		}
		if (ch === "/") {
			i++;
			while (i < content.length && !isDelimiterOrSpace(content[i])) i++;
			if (inText) operands.push({ kind: "other" });
			continue;
		}

		// Operator or number token (also handles single-char `'` and `"` operators).
		let token: string;
		if (ch === "'" || ch === '"') {
			token = ch;
			i++;
		} else {
			const tokStart = i;
			while (i < content.length && !isDelimiterOrSpace(content[i])) i++;
			if (i === tokStart) {
				i++;
				continue;
			}
			token = content.slice(tokStart, i);
		}

		if (token === "BT") {
			inText = true;
			operands.length = 0;
			continue;
		}
		if (token === "ET") {
			inText = false;
			operands.length = 0;
			pushLineBreak();
			continue;
		}
		if (!inText) continue;

		const asNum = Number(token);
		if (Number.isFinite(asNum) && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(token)) {
			operands.push({ kind: "number", value: asNum });
			continue;
		}

		if (token === "Tj") {
			const arg = operands[operands.length - 1];
			if (arg?.kind === "string") chunks.push(arg.value);
		} else if (token === "TJ") {
			const arg = operands[operands.length - 1];
			if (arg?.kind === "array") {
				for (const item of arg.items) {
					if (item.kind === "string") {
						chunks.push(item.value);
					} else if (item.kind === "number" && item.value <= TEXT_KERNING_SPACE_THRESHOLD) {
						const prev = chunks[chunks.length - 1] ?? "";
						if (prev && !prev.endsWith(" ") && !prev.endsWith("\n")) chunks.push(" ");
					}
				}
			}
		} else if (token === "'" || token === '"') {
			pushLineBreak();
			const arg = operands[operands.length - 1];
			if (arg?.kind === "string") chunks.push(arg.value);
		} else if (token === "T*") {
			pushLineBreak();
		} else if (token === "Td" || token === "TD") {
			const ty = operands[operands.length - 1];
			if (ty?.kind === "number" && Math.abs(ty.value) > 0.01) {
				pushLineBreak();
			}
		} else if (token === "Tm") {
			if (chunks.length > 0 && !chunks[chunks.length - 1].endsWith("\n")) {
				chunks.push("\n");
			}
		}
		operands.length = 0;
	}

	return chunks.join("");
}

function findPrecedingDictionary(rawLatin1: string, streamKeywordPos: number): string {
	// Walk back past whitespace to find the dictionary closing `>>` immediately before `stream`.
	let end = streamKeywordPos - 1;
	while (end >= 0 && /\s/.test(rawLatin1[end])) end--;
	if (end < 1 || rawLatin1[end] !== ">" || rawLatin1[end - 1] !== ">") return "";
	let depth = 0;
	for (let i = end; i >= 1; i--) {
		if (rawLatin1[i] === ">" && rawLatin1[i - 1] === ">") {
			depth++;
			i--;
		} else if (rawLatin1[i] === "<" && rawLatin1[i - 1] === "<") {
			depth--;
			if (depth === 0) return rawLatin1.slice(i - 1, end + 1);
			i--;
		}
	}
	return "";
}

function inflatePdfStream(slice: Buffer): Buffer | undefined {
	try {
		return inflateSync(slice, { maxOutputLength: MAX_INFLATED_STREAM_BYTES });
	} catch {
		try {
			return inflateRawSync(slice, { maxOutputLength: MAX_INFLATED_STREAM_BYTES });
		} catch {
			return undefined;
		}
	}
}

/**
 * Extract readable text from a PDF byte buffer. Supports uncompressed and `/FlateDecode` streams,
 * `BT...ET` text blocks, `Tj`, `TJ`, `'`, `"`, escaped literal strings, and hex / UTF-16BE strings.
 */
export function extractPdfText(bytes: Uint8Array): ExtractedPdfDocument {
	const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
	const raw = buffer.toString("latin1");
	if (!raw.includes("%PDF-")) {
		return { kind: "pdf-text", pages: 0, text: "" };
	}

	const pageMatches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
	let pages = pageMatches ? pageMatches.length : 0;

	const extractedBlocks: string[] = [];
	const streamPattern = /\bstream\r?\n/g;
	for (;;) {
		const match = streamPattern.exec(raw);
		if (!match) break;
		const streamStart = match.index + match[0].length;
		const endStreamPos = raw.indexOf("endstream", streamStart);
		if (endStreamPos === -1) break;
		streamPattern.lastIndex = endStreamPos + "endstream".length;

		let streamEnd = endStreamPos;
		if (streamEnd > streamStart && raw[streamEnd - 1] === "\n") streamEnd--;
		if (streamEnd > streamStart && raw[streamEnd - 1] === "\r") streamEnd--;

		const dict = findPrecedingDictionary(raw, match.index);
		// Skip image and non-text binary XObjects.
		if (/\/Subtype\s*\/Image\b/.test(dict) || /\/DCTDecode\b|\/JPXDecode\b|\/CCITTFaxDecode\b/.test(dict)) {
			continue;
		}

		const isFlate = /\/FlateDecode\b/.test(dict);
		const hasOtherFilter = /\/Filter\b/.test(dict) && !isFlate;
		if (hasOtherFilter) continue;

		let streamBytes: Buffer = buffer.subarray(streamStart, streamEnd);
		if (isFlate) {
			const inflated = inflatePdfStream(streamBytes);
			if (!inflated) continue;
			streamBytes = inflated;
		}

		const decoded = streamBytes.toString("latin1");
		if (!decoded.includes("BT")) continue;
		const text = extractTextFromContentStream(decoded).trim();
		if (text) extractedBlocks.push(text);
	}

	const combined = extractedBlocks
		.join("\n\n")
		.replace(/[ \t]+\n/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	if (pages === 0 && combined.length > 0) pages = 1;

	return { kind: "pdf-text", pages, text: combined };
}
