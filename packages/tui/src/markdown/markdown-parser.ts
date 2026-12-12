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

const markdownParser = new Marked();
markdownParser.setOptions({
	tokenizer: new MarkdownTokenizer(),
});
const cjkEmStrong = markedCjkFriendly().tokenizer?.emStrong;
markdownParser.use({
	...(cjkEmStrong ? { tokenizer: { emStrong: cjkEmStrong } } : {}),
	extensions: [...LATEX_MARKDOWN_EXTENSIONS],
});

/** Lex Markdown source into block tokens, trimming streamed partial fences and hiding HTML comments. */
export function parseMarkdown(source: string): TokensList {
	const tokens = markdownParser.lexer(source);
	trimPartialClosingFences(tokens);
	removeHtmlCommentBlocks(tokens);
	return tokens;
}
