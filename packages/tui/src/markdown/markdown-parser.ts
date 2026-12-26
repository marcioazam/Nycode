import { Marked, Tokenizer, type Tokens, type TokensList } from "marked";
import markedCjkFriendly from "marked-cjk-friendly";
import { cjkPunctuationRegex } from "../ansi-text/ansi-text.ts";
import { LATEX_MARKDOWN_EXTENSIONS } from "./latex-tokenizer.ts";
import { sanitizeMarkdownSource } from "./source-sanitizer.ts";
import { removeHtmlCommentBlocks, trimPartialClosingFences } from "./token-cleanup.ts";

const STRICT_STRIKETHROUGH_REGEX = /^(~~)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/;

class MarkdownTokenizer extends Tokenizer {
	override url(src: string): Tokens.Link | undefined {
		const token = super.url(src);
		if (!token) return undefined;

		// Bare URLs stop at CJK punctuation; explicit links and angle autolinks
		// use separate tokenizers and can still contain these characters.
		const punctuationIndex = token.raw.search(cjkPunctuationRegex);
		return punctuationIndex < 0 ? token : super.url(token.raw.slice(0, punctuationIndex));
	}

	override del(src: string): Tokens.Del | undefined {
		const match = STRICT_STRIKETHROUGH_REGEX.exec(src);
		if (!match) {
			return undefined;
		}

		const text = match[2];
		if (text === undefined) {
			return undefined;
		}
		return {
			type: "del",
			raw: match[0],
			text,
			tokens: this.lexer.inlineTokens(text),
		};
	}

	override inlineText(src: string): Tokens.Text | undefined {
		const token = super.inlineText(src);
		// marked decodes &#N; after the source sanitizer (CWE-150); decoded &#13; also arrives after CR normalization.
		// Only a decoded piece differs from its raw text: any other control character comes from a transformer (the source
		// is sanitized before the transform). marked splits text before "[", so a transformer's color ends a piece with
		// its ESC, which is kept. shortcut: an ESC inside a decoded piece (an OSC next to a reference) is still dropped.
		if (token && token.text !== token.raw) {
			const esc = token.raw.endsWith("\x1b") ? "\x1b" : "";
			const decoded = token.text.slice(0, token.text.length - esc.length);
			token.text = sanitizeMarkdownSource(decoded).replaceAll("\r", "") + esc;
		}
		return token;
	}
}

// marked scans the whole rest of the source for the closer of every emphasis opener, so unclosed openers make a
// source quadratic. An opener now sees at most this many delimiter runs after its own: a closer further away leaves
// the opener as text (ordinary documents never nest emphasis that deep).
const MAX_EMPHASIS_DELIMITER_RUNS = 64;
const DELIMITER_RUN_REGEX = /[*_]+/g;

/** Length of the part of `src` an emphasis opener may scan, cut after a whole delimiter run plus one more character. */
function emphasisWindowLength(src: string, maskedSrc: string): number {
	const offset = maskedSrc.length - src.length;
	DELIMITER_RUN_REGEX.lastIndex = offset;
	// The first run is the opener itself.
	let match = DELIMITER_RUN_REGEX.exec(maskedSrc);
	for (let runs = 0; match && runs < MAX_EMPHASIS_DELIMITER_RUNS; runs++) match = DELIMITER_RUN_REGEX.exec(maskedSrc);
	if (!match) return src.length;
	// The character after the run is the lookahead the closer patterns need; a lone high surrogate would not classify.
	const end = match.index + match[0].length;
	const high = maskedSrc.charCodeAt(end) >= 0xd800 && maskedSrc.charCodeAt(end) <= 0xdbff;
	return Math.min(src.length, end - offset + (high ? 2 : 1));
}

/**
 * The part of `maskedSrc` that goes with `length` characters of the source at `offset`. It ends where they end, because
 * marked finds the opener by the distance to the end, and starts two characters before the delimiter run that the opener
 * is in: nothing further back decides whether a run opens emphasis, and a copy of all of it per opener is quadratic.
 */
function emphasisWindow(maskedSrc: string, offset: number, length: number): string {
	let start = offset;
	while (start > 0 && maskedSrc[start - 1] === maskedSrc[offset]) start--;
	return maskedSrc.slice(Math.max(0, start - 4), offset + length);
}

const markdownParser = new Marked();
markdownParser.setOptions({
	tokenizer: new MarkdownTokenizer(),
});
const cjkEmStrong = markedCjkFriendly().tokenizer?.emStrong;
markdownParser.use({
	...(cjkEmStrong
		? {
				tokenizer: {
					emStrong(this: Tokenizer, src: string, maskedSrc: string, prevChar?: string) {
						// Only `*` or `_` opens emphasis. Elsewhere the window scan, which reads ahead to the next delimiter runs,
						// would run at every position of a long line with few delimiters and make it quadratic.
						if (src[0] !== "*" && src[0] !== "_") return cjkEmStrong.call(this, src, maskedSrc, prevChar);
						const length = emphasisWindowLength(src, maskedSrc);
						const opener = src.slice(0, length);
						const masked = emphasisWindow(maskedSrc, maskedSrc.length - src.length, length);
						// `false` leaves the opener to marked, which would read the whole source again: it gets the window too.
						const token = cjkEmStrong.call(this, opener, masked, prevChar);
						return token === false ? Tokenizer.prototype.emStrong.call(this, opener, masked, prevChar) : token;
					},
				},
			}
		: {}),
	extensions: [...LATEX_MARKDOWN_EXTENSIONS],
});

/** Lex Markdown source into block tokens, trimming streamed partial fences and hiding HTML comments. */
export function parseMarkdown(source: string): TokensList {
	const tokens = markdownParser.lexer(source);
	trimPartialClosingFences(tokens);
	removeHtmlCommentBlocks(tokens);
	return tokens;
}
