// Local, dependency-free PDF text extraction for web_fetch (experimental.webV2): inflate the content streams and read
// the text-showing operators (Tj, TJ, ', "). Covers PDFs with standard font encodings; CID fonts and scans yield no
// text, which the caller reports instead of showing decoded binary.
// shortcut: no font CMaps or ToUnicode tables, so CJK/CID-font PDFs come out empty; add a PDF library if users need them.
import { inflateSync } from "node:zlib";

// Bounds a decompression bomb: the inflated streams of one PDF never exceed this in total.
const MAX_INFLATED_BYTES = 32 * 1024 * 1024;
const MAX_TEXT_CHARS = 2_000_000;

/** The page count and the text of a PDF's content streams. */
export function pdfText(bytes: Buffer): { pages: number; text: string } {
	const raw = bytes.toString("latin1");
	const pages = (raw.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
	let budget = MAX_INFLATED_BYTES;
	const parts: string[] = [];
	let size = 0;
	for (const match of raw.matchAll(/<<((?:(?!>>)[\s\S]){0,2000}?)>>\s*stream\r?\n/g)) {
		const start = (match.index ?? 0) + match[0].length;
		const end = raw.indexOf("endstream", start);
		if (end === -1 || budget <= 0) break;
		const dict = match[1] ?? "";
		if (/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/Length1|\/FontFile/.test(dict)) continue;
		let content: string;
		try {
			const body = bytes.subarray(start, end);
			content = /\/FlateDecode/.test(dict)
				? inflateSync(body, { maxOutputLength: budget }).toString("latin1")
				: /\/Filter/.test(dict)
					? ""
					: body.toString("latin1");
		} catch {
			continue; // a stream that does not inflate (truncated, other filter) carries no text we can read
		}
		budget -= content.length;
		const text = showText(content);
		if (!text) continue;
		parts.push(text);
		size += text.length;
		if (size > MAX_TEXT_CHARS) break;
	}
	return {
		pages,
		text: parts
			.join("\n")
			.replace(/[ \t]+\n/g, "\n")
			.replace(/\n{3,}/g, "\n\n")
			.trim(),
	};
}

/** The strings a content stream shows, a line per text line (Td/TD/T*, quote operators) or text block (ET). */
function showText(content: string): string {
	let out = "";
	const tokens = content.matchAll(/\((?:\\[\s\S]|[^\\)])*\)|\[[^\]]*\]\s*TJ|T\*|Td|TD|ET|'|"/g);
	for (const [token] of tokens) {
		if (token.startsWith("(")) out += unescapePdfString(token.slice(1, -1));
		else if (token.startsWith("[")) {
			for (const piece of token.matchAll(/\((?:\\[\s\S]|[^\\)])*\)|-?\d+(?:\.\d+)?/g)) {
				const value = piece[0];
				if (value.startsWith("(")) out += unescapePdfString(value.slice(1, -1));
				// A large negative kern inside TJ is a word gap.
				else if (Number(value) < -200) out += " ";
			}
		} else if (token === "ET") out += "\n";
		else out += "\n";
	}
	return out.replace(/[^\S\n]+/g, " ").trim();
}

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "", f: "", "(": "(", ")": ")", "\\": "\\" };

function unescapePdfString(text: string): string {
	return text.replace(/\\([0-7]{1,3}|[\s\S])/g, (_m, code: string) =>
		/^[0-7]/.test(code)
			? String.fromCharCode(Number.parseInt(code, 8))
			: (ESCAPES[code] ?? (code === "\n" ? "" : code)),
	);
}
