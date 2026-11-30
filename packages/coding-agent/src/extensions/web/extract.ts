/**
 * Local web document extraction pipeline over nycode's DNS-pinned `httpFetch` transport.
 *
 * - Negotiates `Accept: text/markdown, text/html;q=0.9, application/pdf;q=0.8, *\/*;q=0.5`.
 * - Enforces `allowRemoteHostedProviders: false` by default (never forwards user URLs to remote
 *   third-party scraper APIs).
 * - Performs Readability-grade HTML article extraction (boilerplate removal + candidate block
 *   scoring) with linear pre-parse caps (`<= 2_000_000` chars and nesting depth `<= 128`), falling
 *   back to linear `htmlToMarkdown` on pathological HTML.
 * - Strips heavy `data:` URIs and supports pure-TS local PDF text extraction.
 */

import { TextDecoder } from "node:util";
import { htmlToMarkdown, removeTags } from "../_shared/web/html-markdown.ts";
import { extractPdfText } from "./pdf.ts";

export const WEB_FETCH_ACCEPT_HEADER = "text/markdown, text/html;q=0.9, application/pdf;q=0.8, */*;q=0.5";
export const MAX_READABILITY_HTML_CHARS = 2_000_000;
export const MAX_READABILITY_DOM_DEPTH = 128;

export type ExtractedDocument =
	| {
			readonly kind: "markdown";
			readonly title?: string;
			readonly text: string;
			readonly source: "native-md" | "readability" | "linear-fallback";
	  }
	| { readonly kind: "pdf-text"; readonly pages: number; readonly text: string }
	| { readonly kind: "plain-text"; readonly text: string };

export interface ExtractDocumentOptions {
	readonly bytes: Uint8Array;
	readonly contentType: string;
	readonly url?: string;
	/** Always `false` by default: never send user URLs to remote third-party extraction services. */
	readonly allowRemoteHostedProviders?: boolean;
	readonly maxHtmlChars?: number;
	readonly maxDomDepth?: number;
}

export interface HtmlExtractOptions {
	readonly maxHtmlChars?: number;
	readonly maxDomDepth?: number;
}

const VOID_TAGS: ReadonlySet<string> = new Set([
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr",
]);

const BOILERPLATE_TAGS: ReadonlySet<string> = new Set([
	"script",
	"style",
	"noscript",
	"head",
	"svg",
	"nav",
	"header",
	"footer",
	"aside",
	"iframe",
	"form",
	"menu",
	"dialog",
	"template",
]);

const CANDIDATE_TAGS: ReadonlySet<string> = new Set(["article", "main", "section", "div"]);

const BOILERPLATE_ATTR_RE =
	/\b(?:role\s*=\s*["'](?:navigation|banner|contentinfo|complementary|search)["']|aria-hidden\s*=\s*["']true["'])/i;
const NEGATIVE_HINT_RE =
	/(?:^|[-_\s])(?:nav|navbar|navigation|sidebar|side-bar|footer|header|menu|breadcrumb|cookie|consent|banner|promo|advert|ad-slot|ads|social|share|comments?|related|widget|popup|modal)(?:$|[-_\s])/i;
const POSITIVE_HINT_RE =
	/(?:^|[-_\s])(?:article|main|content|post|entry|prose|markdown|documentation|docs|story|body|text)(?:$|[-_\s])/i;

// Strip heavy data: URIs (base64 images, fonts, inline blobs >= 48 payload chars).
const HEAVY_MARKDOWN_DATA_URI = /(!?\[[^\]]*\]\()data:[a-z0-9.+-]+\/[a-z0-9.+-]+[^)]{32,}(\))/gi;
const HEAVY_HTML_DATA_URI = /\b(src|href|srcset)\s*=\s*(["'])data:[a-z0-9.+-]+\/[a-z0-9.+-]+[^"']{32,}\2/gi;
const HEAVY_BARE_DATA_URI = /\bdata:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{32,}/gi;

/** Remove heavy `data:` URIs (base64 images, fonts, embedded payloads) from HTML or Markdown. */
export function stripHeavyDataUris(text: string): string {
	return text
		.replace(HEAVY_MARKDOWN_DATA_URI, "$1[data-uri-omitted]$2")
		.replace(HEAVY_HTML_DATA_URI, "$1=$2$2")
		.replace(HEAVY_BARE_DATA_URI, "[data-uri-omitted]");
}

/**
 * Measure maximum HTML element nesting depth in one linear pass, stopping early once `limit` is
 * exceeded so deeply nested pathological pages never blow the call stack or waste CPU.
 */
export function measureHtmlNestingDepth(html: string, limit: number = MAX_READABILITY_DOM_DEPTH): number {
	let depth = 0;
	let maxDepth = 0;
	const tagRe = /<(\/?)([A-Za-z][A-Za-z0-9:-]*)\b([^<>]*)>/g;
	for (;;) {
		const match = tagRe.exec(html);
		if (!match) break;
		const isClose = match[1] === "/";
		const tag = match[2].toLowerCase();
		const attrs = match[3];
		if (VOID_TAGS.has(tag) || attrs.trimEnd().endsWith("/")) continue;
		if (isClose) {
			if (depth > 0) depth--;
		} else {
			depth++;
			if (depth > maxDepth) {
				maxDepth = depth;
				if (maxDepth > limit) return maxDepth;
			}
		}
	}
	return maxDepth;
}

function declaredCharset(contentType: string): string {
	const match = /charset=(?:"([^"]*)"|'([^']*)'|([^;\s]*))/i.exec(contentType);
	return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim() || "utf-8";
}

function decodeTextBytes(bytes: Uint8Array, contentType: string): string {
	try {
		return new TextDecoder(declaredCharset(contentType)).decode(bytes);
	} catch {
		return new TextDecoder().decode(bytes);
	}
}

const TITLE_ENTITIES: Readonly<Record<string, string>> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&#x27;": "'",
};

function extractTitle(html: string): string | undefined {
	const match = /<title\b[^<>]*>([\s\S]*?)<\/title>/i.exec(html);
	if (!match) return undefined;
	const cleaned = removeTags(match[1])
		.replace(/&(?:amp|lt|gt|quot|#39|#x27);/gi, (entity) => TITLE_ENTITIES[entity.toLowerCase()] ?? entity)
		.replace(/\s+/g, " ")
		.trim();
	return cleaned || undefined;
}

function extractIdAndClass(attrs: string): string {
	const parts: string[] = [];
	const attrRe = /\b(?:id|class)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
	for (;;) {
		const match = attrRe.exec(attrs);
		if (!match) break;
		const val = match[1] ?? match[2];
		if (val) parts.push(val);
	}
	return parts.join(" ");
}

function isBoilerplateContainer(tag: string, attrs: string): boolean {
	if (BOILERPLATE_TAGS.has(tag)) return true;
	if (tag === "body" || tag === "html" || tag === "article" || tag === "main") return false;
	if (BOILERPLATE_ATTR_RE.test(attrs)) return true;
	const hint = extractIdAndClass(attrs);
	if (!hint) return false;
	return NEGATIVE_HINT_RE.test(hint) && !POSITIVE_HINT_RE.test(hint);
}

function stripHtmlComments(html: string): string {
	let cursor = 0;
	const out: string[] = [];
	while (cursor < html.length) {
		const start = html.indexOf("<!--", cursor);
		if (start < 0) {
			out.push(html.slice(cursor));
			break;
		}
		out.push(html.slice(cursor, start), " ");
		const endStandard = html.indexOf("-->", start + 4);
		const endBang = html.indexOf("--!>", start + 4);
		let end = -1;
		let closeLen = 0;
		if (endStandard >= 0 && (endBang < 0 || endStandard <= endBang)) {
			end = endStandard;
			closeLen = 3;
		} else if (endBang >= 0) {
			end = endBang;
			closeLen = 4;
		}
		if (end < 0) break;
		cursor = end + closeLen;
	}
	return out.join("");
}

/**
 * Strip comments and boilerplate elements (`script`, `style`, `nav`, `header`, `footer`, `aside`,
 * `svg`, etc., plus obvious sidebar/banner containers) in a single linear pass.
 */
function stripBoilerplateHtml(html: string): string {
	const withoutComments = stripHtmlComments(html);
	const tagRe = /<(\/?)([A-Za-z][A-Za-z0-9:-]*)\b([^<>]*)>/g;
	const out: string[] = [];
	let cursor = 0;
	let skipTag: string | undefined;
	let skipDepth = 0;

	for (;;) {
		const match = tagRe.exec(withoutComments);
		if (!match) break;
		const isClose = match[1] === "/";
		const tag = match[2].toLowerCase();
		const attrs = match[3];
		const selfClosing = VOID_TAGS.has(tag) || attrs.trimEnd().endsWith("/");

		if (skipTag !== undefined) {
			if (tag === skipTag) {
				if (isClose) {
					skipDepth--;
					if (skipDepth === 0) {
						skipTag = undefined;
						cursor = match.index + match[0].length;
					}
				} else if (!selfClosing) {
					skipDepth++;
				}
			}
			continue;
		}

		if (!isClose && !selfClosing && isBoilerplateContainer(tag, attrs)) {
			out.push(withoutComments.slice(cursor, match.index));
			out.push(" ");
			skipTag = tag;
			skipDepth = 1;
			cursor = match.index + match[0].length;
		}
	}

	if (skipTag === undefined) {
		out.push(withoutComments.slice(cursor));
	}
	return out.join("");
}

interface CandidateBlock {
	readonly tag: string;
	readonly attrs: string;
	readonly innerHtml: string;
	readonly score: number;
	readonly textLength: number;
}

function linkTextLength(html: string): number {
	let total = 0;
	const anchorRe = /<a\b[^<>]*>([\s\S]*?)<\/a>/gi;
	for (;;) {
		const match = anchorRe.exec(html);
		if (!match) break;
		total += removeTags(match[1]).replace(/\s+/g, " ").trim().length;
	}
	return total;
}

function scoreCandidate(tag: string, attrs: string, innerHtml: string): CandidateBlock {
	const plainText = removeTags(innerHtml).replace(/\s+/g, " ").trim();
	const textLength = plainText.length;
	if (textLength === 0) {
		return { tag, attrs, innerHtml, score: -1000, textLength: 0 };
	}

	let score = 0;
	if (tag === "article") score += 45;
	else if (tag === "main") score += 40;
	else if (tag === "section") score += 10;

	const hint = extractIdAndClass(attrs);
	if (hint) {
		if (POSITIVE_HINT_RE.test(hint)) score += 25;
		if (NEGATIVE_HINT_RE.test(hint)) score -= 35;
	}

	const paragraphs = (innerHtml.match(/<p\b/gi) ?? []).length;
	const headings = (innerHtml.match(/<h[1-3]\b/gi) ?? []).length;
	const punctuation = (plainText.match(/[.,;:!?]/g) ?? []).length;
	const links = linkTextLength(innerHtml);
	const linkDensity = links / Math.max(1, textLength);

	score += paragraphs * 8;
	score += Math.min(headings, 4) * 5;
	score += Math.min(punctuation, 80) * 0.5;
	score += Math.min(textLength, 4000) / 40;
	score *= 1 - Math.min(0.85, linkDensity);

	return { tag, attrs, innerHtml, score, textLength };
}

function pickBestArticleHtml(cleanedHtml: string): string {
	const bodyMatch = /<body\b[^<>]*>([\s\S]*?)<\/body>/i.exec(cleanedHtml);
	const scope = bodyMatch ? bodyMatch[1] : cleanedHtml;

	const tagRe = /<(\/?)(article|main|section|div)\b([^<>]*)>/gi;
	const stack: Array<{ tag: string; attrs: string; innerStart: number }> = [];
	const candidates: CandidateBlock[] = [];

	for (;;) {
		const match = tagRe.exec(scope);
		if (!match) break;
		const isClose = match[1] === "/";
		const tag = match[2].toLowerCase();
		const attrs = match[3];
		if (!CANDIDATE_TAGS.has(tag)) continue;

		if (!isClose) {
			if (attrs.trimEnd().endsWith("/")) continue;
			stack.push({ tag, attrs, innerStart: match.index + match[0].length });
		} else {
			for (let s = stack.length - 1; s >= 0; s--) {
				if (stack[s].tag === tag) {
					const open = stack.splice(s, 1)[0];
					const innerHtml = scope.slice(open.innerStart, match.index);
					candidates.push(scoreCandidate(open.tag, open.attrs, innerHtml));
					break;
				}
			}
		}
	}

	const totalBodyChars = removeTags(scope).replace(/\s+/g, " ").trim().length;
	let best: CandidateBlock | undefined;
	for (const candidate of candidates) {
		if (!best || candidate.score > best.score) best = candidate;
	}

	if (
		best &&
		best.score > 10 &&
		(best.tag === "article" || best.tag === "main"
			? best.textLength >= 30
			: best.textLength >= 80 && best.textLength >= totalBodyChars * 0.2)
	) {
		return best.innerHtml;
	}

	return scope;
}

/**
 * Extract the primary readable article from HTML as Markdown, enforcing pre-parse size and nesting
 * depth limits (`<= 2_000_000` chars and depth `<= 128`) and falling back to linear
 * `htmlToMarkdown` on pathological input.
 */
export function extractReadableHtml(
	html: string,
	options: HtmlExtractOptions = {},
): { readonly title?: string; readonly markdown: string; readonly source: "readability" | "linear-fallback" } {
	const maxChars = options.maxHtmlChars ?? MAX_READABILITY_HTML_CHARS;
	const maxDepth = options.maxDomDepth ?? MAX_READABILITY_DOM_DEPTH;

	if (html.length > maxChars || measureHtmlNestingDepth(html, maxDepth) > maxDepth) {
		return {
			markdown: stripHeavyDataUris(htmlToMarkdown(stripHeavyDataUris(html))),
			source: "linear-fallback",
		};
	}

	const title = extractTitle(html);
	const withoutBoilerplate = stripBoilerplateHtml(html);
	const mainHtml = pickBestArticleHtml(withoutBoilerplate);
	let markdown = stripHeavyDataUris(htmlToMarkdown(stripHeavyDataUris(mainHtml)));

	if (!markdown.trim()) {
		markdown = stripHeavyDataUris(htmlToMarkdown(stripHeavyDataUris(withoutBoilerplate)));
	}

	if (title && markdown && !markdown.startsWith("# ")) {
		const firstLine = markdown.split("\n", 1)[0] ?? "";
		if (!firstLine.toLowerCase().includes(title.toLowerCase())) {
			markdown = `# ${title}\n\n${markdown}`;
		}
	}

	return {
		...(title ? { title } : {}),
		markdown,
		source: "readability",
	};
}

function looksLikePdf(bytes: Uint8Array, contentType: string): boolean {
	if (contentType.includes("application/pdf")) return true;
	if (bytes.byteLength < 5) return false;
	return (
		bytes[0] === 0x25 && // %
		bytes[1] === 0x50 && // P
		bytes[2] === 0x44 && // D
		bytes[3] === 0x46 && // F
		bytes[4] === 0x2d // -
	);
}

/**
 * Extract a fetched HTTP response body locally into Markdown, PDF text, or plain text.
 * Never delegates to remote hosted extraction providers (`allowRemoteHostedProviders` defaults to
 * `false` and remote hosted providers are rejected fail-closed).
 */
export function extractDocument(options: ExtractDocumentOptions): ExtractedDocument {
	if (options.allowRemoteHostedProviders === true) {
		throw new Error("Remote hosted extraction providers are not supported; local extraction only");
	}
	const mime = options.contentType.toLowerCase();
	if (looksLikePdf(options.bytes, mime)) {
		return extractPdfText(options.bytes);
	}

	const decoded = decodeTextBytes(options.bytes, options.contentType);
	if (mime.includes("text/markdown") || mime.includes("text/x-markdown")) {
		return {
			kind: "markdown",
			text: stripHeavyDataUris(decoded).trim(),
			source: "native-md",
		};
	}

	if (mime.includes("text/html") || mime.includes("application/xhtml+xml")) {
		const extracted = extractReadableHtml(decoded, {
			maxHtmlChars: options.maxHtmlChars,
			maxDomDepth: options.maxDomDepth,
		});
		return {
			kind: "markdown",
			...(extracted.title ? { title: extracted.title } : {}),
			text: extracted.markdown,
			source: extracted.source,
		};
	}

	return {
		kind: "plain-text",
		text: stripHeavyDataUris(decoded),
	};
}
