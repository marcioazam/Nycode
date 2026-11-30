const HARMONY_CONTROL_TOKEN_PATTERN = /<\|(channel|start|end|message|call|return|constrain)\|>/g;
const DSML_TAG_PATTERN = /<(?:｜|\|)DSML(?:｜|\|)[^>]*>/g;
const THINK_BLOCK_PATTERN = /<think>([\s\S]*?)<\/think>/gi;

interface Segment {
	fenced: boolean;
	text: string;
}

/** Split markdown text into fenced code segments (` ``` ` or `~~~`) and unfenced prose segments. */
function splitByCodeFences(text: string): Segment[] {
	const lines = text.split("\n");
	const segments: Segment[] = [];
	let currentLines: string[] = [];
	let inFence = false;
	let fenceChar = "";
	let fenceLen = 0;

	const flush = (fenced: boolean) => {
		if (currentLines.length === 0) return;
		segments.push({ fenced, text: currentLines.join("\n") });
		currentLines = [];
	};

	for (const line of lines) {
		const trimmed = line.trimStart();
		const match = /^(`{3,}|~{3,})/.exec(trimmed);
		if (!inFence && match) {
			flush(false);
			inFence = true;
			fenceChar = match[1][0]!;
			fenceLen = match[1].length;
			currentLines.push(line);
		} else if (
			inFence &&
			match &&
			match[1][0] === fenceChar &&
			match[1].length >= fenceLen &&
			trimmed.slice(match[1].length).trim() === ""
		) {
			currentLines.push(line);
			flush(true);
			inFence = false;
			fenceChar = "";
			fenceLen = 0;
		} else {
			currentLines.push(line);
		}
	}
	flush(inFence);
	return segments;
}

export interface HealedReasoningResult {
	visibleText: string;
	extractedThinking: string[];
}

/**
 * Strip DeepSeek `<｜DSML｜...>` markup and extract `<think>...</think>` blocks leaked into
 * visible assistant text by open-weight / OpenAI-compatible gateways, while leaving any
 * literal examples inside fenced Markdown code blocks completely untouched.
 */
export function healLeakedReasoningText(text: string): HealedReasoningResult {
	if (!text.includes("<think>") && !text.includes("<THINK>") && !text.includes("DSML")) {
		return { visibleText: text, extractedThinking: [] };
	}
	const extractedThinking: string[] = [];
	const segments = splitByCodeFences(text);
	const healedSegments = segments.map((segment) => {
		if (segment.fenced) return segment.text;
		const withoutDsml = segment.text.replace(DSML_TAG_PATTERN, "");
		return withoutDsml.replace(THINK_BLOCK_PATTERN, (_full, inner: string) => {
			const trimmed = inner.trim();
			if (trimmed.length > 0) extractedThinking.push(trimmed);
			return "";
		});
	});
	return {
		visibleText: healedSegments.join("\n").replace(/^\n+/, ""),
		extractedThinking,
	};
}

/**
 * Escape reserved Harmony control tokens (`<|channel|>`, `<|start|>`, `<|end|>`, ...) in user
 * or tool inputs so literal tokens in source files do not break template parsing on open-weight servers.
 */
export function escapeHarmonyControlTokens(text: string): string {
	if (!text.includes("<|")) return text;
	return text.replace(HARMONY_CONTROL_TOKEN_PATTERN, "<\u200b|$1|\u200b>");
}
