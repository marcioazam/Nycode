/**
 * Pure context breakdown calculator, section provenance analyzer, and Window/Fit proportional bar map.
 * Zero LLM tokens, zero I/O.
 */

export type ContextCategoryId =
	| "system-base"
	| "project-docs"
	| "skills"
	| "tools-schemas"
	| "messages-conversation"
	| "tool-results"
	| "images";

export type MapScaleMode = "window" | "fit";

export interface CategoryUsage {
	readonly id: ContextCategoryId;
	readonly label: string;
	readonly glyph: string;
	readonly tokens: number;
	readonly detail?: string;
}

export interface PromptSectionProvenance {
	readonly name: string;
	readonly category: "system-base" | "project-docs" | "skills";
	readonly chars: number;
	readonly tokens: number;
}

export interface ToolSchemaInput {
	readonly name: string;
	readonly description?: string;
	readonly parameters?: unknown;
	readonly source?: string;
}

export interface BreakdownInput {
	readonly systemPrompt: string;
	readonly tools: readonly ToolSchemaInput[];
	readonly messages: readonly unknown[];
	readonly contextWindow: number;
	readonly reportedTokens?: number | null;
}

export interface ContextBreakdown {
	readonly categories: readonly CategoryUsage[];
	readonly sections: readonly PromptSectionProvenance[];
	readonly estimatedTotalTokens: number;
	readonly effectiveTotalTokens: number;
	readonly contextWindow: number;
	readonly freeTokens: number;
	readonly builtinToolCount: number;
	readonly mcpToolCount: number;
	readonly imageCount: number;
}

const CHARS_PER_TOKEN = 4;
const IMAGE_FALLBACK_TOKENS = 1000;
const FIT_MIN_TOKENS = 10_000;
const FIT_HEADROOM_FACTOR = 1.15;

export function estimateTokensFromChars(chars: number): number {
	if (chars <= 0) return 0;
	return Math.ceil(chars / CHARS_PER_TOKEN);
}

export function estimateTokensFromText(text: string): number {
	return estimateTokensFromChars(text.length);
}

/**
 * Splits a system prompt into base instructions, project docs/rules, and skills blocks.
 */
export function analyzeSystemPromptSections(systemPrompt: string): {
	readonly sections: readonly PromptSectionProvenance[];
	readonly systemBaseTokens: number;
	readonly projectDocsTokens: number;
	readonly skillsTokens: number;
} {
	if (!systemPrompt.trim()) {
		return { sections: [], systemBaseTokens: 0, projectDocsTokens: 0, skillsTokens: 0 };
	}

	const sections: PromptSectionProvenance[] = [];
	const lines = systemPrompt.split("\n");
	let currentName = "system-base";
	let currentCategory: "system-base" | "project-docs" | "skills" = "system-base";
	let currentChars = 0;

	const flush = (): void => {
		if (currentChars <= 0) return;
		sections.push({
			name: currentName,
			category: currentCategory,
			chars: currentChars,
			tokens: estimateTokensFromChars(currentChars),
		});
		currentChars = 0;
	};

	for (const line of lines) {
		const detected = classifySectionHeading(line);
		if (detected) {
			flush();
			currentName = detected.name;
			currentCategory = detected.category;
		}
		currentChars += line.length + 1;
	}
	flush();

	let systemBaseTokens = 0;
	let projectDocsTokens = 0;
	let skillsTokens = 0;
	for (const sec of sections) {
		if (sec.category === "project-docs") projectDocsTokens += sec.tokens;
		else if (sec.category === "skills") skillsTokens += sec.tokens;
		else systemBaseTokens += sec.tokens;
	}

	return { sections, systemBaseTokens, projectDocsTokens, skillsTokens };
}

function classifySectionHeading(
	line: string,
): { readonly name: string; readonly category: "system-base" | "project-docs" | "skills" } | undefined {
	const trimmed = line.trim();
	if (/^<(available_skills|skills)\b/i.test(trimmed) || /^#{1,3}\s+.*\bskills?\b/i.test(trimmed)) {
		return { name: trimmed.replace(/^#+\s*/, "").slice(0, 48), category: "skills" };
	}
	if (
		/^<(project_instructions|project_rules|claude_rules|agents_md|user_rules)\b/i.test(trimmed) ||
		/^#{1,3}\s+.*\b(AGENTS\.md|CLAUDE\.md|project\s+(instructions|rules|context)|guidelines|rules)\b/i.test(trimmed)
	) {
		return { name: trimmed.replace(/^#+\s*/, "").slice(0, 48), category: "project-docs" };
	}
	if (/^#{1,2}\s+\S/.test(trimmed)) {
		const heading = trimmed.replace(/^#+\s*/, "").slice(0, 48);
		return { name: heading, category: "system-base" };
	}
	return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMcpTool(tool: ToolSchemaInput): boolean {
	if (tool.source?.toLowerCase().includes("mcp")) return true;
	return tool.name.startsWith("mcp__") || tool.name.startsWith("mcp:");
}

function estimateToolSchemaTokens(tool: ToolSchemaInput): number {
	let chars = tool.name.length + (tool.description?.length ?? 0);
	if (tool.parameters !== undefined) {
		try {
			chars += JSON.stringify(tool.parameters).length;
		} catch {
			chars += 64;
		}
	}
	return estimateTokensFromChars(chars);
}

function inspectContentParts(content: unknown): {
	readonly textChars: number;
	readonly imageTokens: number;
	readonly imageCount: number;
} {
	if (typeof content === "string") {
		return { textChars: content.length, imageTokens: 0, imageCount: 0 };
	}
	if (!Array.isArray(content)) {
		return { textChars: 0, imageTokens: 0, imageCount: 0 };
	}

	let textChars = 0;
	let imageTokens = 0;
	let imageCount = 0;

	for (const part of content) {
		if (!isRecord(part)) continue;
		const type = typeof part.type === "string" ? part.type : "";
		if (type === "image" || type === "image_url") {
			imageCount++;
			// Do not count raw base64 length as text tokens; approximate image token footprint.
			imageTokens += IMAGE_FALLBACK_TOKENS;
			continue;
		}
		if (typeof part.text === "string") {
			textChars += part.text.length;
		}
		if (typeof part.thinking === "string") {
			textChars += part.thinking.length;
		}
		if (type === "toolCall" || type === "tool_use") {
			if (typeof part.name === "string") textChars += part.name.length;
			if (part.arguments !== undefined || part.input !== undefined) {
				try {
					textChars += JSON.stringify(part.arguments ?? part.input).length;
				} catch {
					textChars += 32;
				}
			}
		}
	}

	return { textChars, imageTokens, imageCount };
}

/**
 * Computes per-category context usage from system prompt, active tools, and session messages.
 */
export function computeContextBreakdown(input: BreakdownInput): ContextBreakdown {
	const promptInfo = analyzeSystemPromptSections(input.systemPrompt);

	let toolsTokens = 0;
	let builtinToolCount = 0;
	let mcpToolCount = 0;
	for (const tool of input.tools) {
		toolsTokens += estimateToolSchemaTokens(tool);
		if (isMcpTool(tool)) mcpToolCount++;
		else builtinToolCount++;
	}

	let conversationChars = 0;
	let toolResultChars = 0;
	let imageTokens = 0;
	let imageCount = 0;

	for (const msg of input.messages) {
		if (!isRecord(msg)) continue;
		const role = typeof msg.role === "string" ? msg.role : "";
		const parts = inspectContentParts(msg.content);
		imageTokens += parts.imageTokens;
		imageCount += parts.imageCount;

		if (role === "toolResult" || role === "tool") {
			toolResultChars += parts.textChars;
		} else if (role === "system") {
			// System messages already accounted for via systemPrompt when present.
			if (!input.systemPrompt) {
				conversationChars += parts.textChars;
			}
		} else {
			conversationChars += parts.textChars;
		}
	}

	const conversationTokens = estimateTokensFromChars(conversationChars);
	const toolResultTokens = estimateTokensFromChars(toolResultChars);

	const categories: CategoryUsage[] = [
		{ id: "system-base", label: "System prompt base", glyph: "█", tokens: promptInfo.systemBaseTokens },
		{ id: "project-docs", label: "Project rules/docs", glyph: "▓", tokens: promptInfo.projectDocsTokens },
		{ id: "skills", label: "Skills", glyph: "▒", tokens: promptInfo.skillsTokens },
		{
			id: "tools-schemas",
			label: "Tools & MCP schemas",
			glyph: "▤",
			tokens: toolsTokens,
			detail: `${builtinToolCount} built-in, ${mcpToolCount} MCP`,
		},
		{ id: "messages-conversation", label: "Conversation", glyph: "■", tokens: conversationTokens },
		{ id: "tool-results", label: "Tool results", glyph: "▫", tokens: toolResultTokens },
		{
			id: "images",
			label: "Images",
			glyph: "◈",
			tokens: imageTokens,
			detail: imageCount > 0 ? `${imageCount} image${imageCount === 1 ? "" : "s"}` : undefined,
		},
	];

	const estimatedTotalTokens = categories.reduce((sum, c) => sum + c.tokens, 0);
	const effectiveTotalTokens =
		typeof input.reportedTokens === "number" && input.reportedTokens >= 0
			? input.reportedTokens
			: estimatedTotalTokens;
	const freeTokens = input.contextWindow > 0 ? Math.max(0, input.contextWindow - effectiveTotalTokens) : 0;

	return {
		categories,
		sections: promptInfo.sections,
		estimatedTotalTokens,
		effectiveTotalTokens,
		contextWindow: input.contextWindow,
		freeTokens,
		builtinToolCount,
		mcpToolCount,
		imageCount,
	};
}

/**
 * Computes the token denominator for either `window` (full context window) or `fit`
 * (zoomed to 115% of current usage with a 10,000-token floor).
 */
export function calculateMapScale(usedTokens: number, contextWindow: number, mode: MapScaleMode): number {
	const safeUsed = Math.max(0, usedTokens);
	if (mode === "window") {
		if (contextWindow > 0) return contextWindow;
		return Math.max(FIT_MIN_TOKENS, safeUsed);
	}
	const zoomed = Math.max(FIT_MIN_TOKENS, Math.ceil(safeUsed * FIT_HEADROOM_FACTOR));
	return contextWindow > 0 ? Math.min(contextWindow, zoomed) : zoomed;
}

/**
 * Renders a proportional segmented ASCII/Unicode usage bar for the chosen scale mode.
 */
export function renderUsageBarMap(
	breakdown: ContextBreakdown,
	mode: MapScaleMode,
	barWidth = 40,
): { readonly scaleTokens: number; readonly bar: string; readonly label: string } {
	const width = Math.max(10, barWidth);
	const scaleTokens = calculateMapScale(breakdown.effectiveTotalTokens, breakdown.contextWindow, mode);
	const nonEmpty = breakdown.categories.filter((c) => c.tokens > 0);
	const totalCategoryTokens = nonEmpty.reduce((s, c) => s + c.tokens, 0);

	const cells: string[] = [];
	const usedRatio = scaleTokens > 0 ? Math.min(1, breakdown.effectiveTotalTokens / scaleTokens) : 0;
	const targetUsedCells = Math.min(width, Math.round(usedRatio * width));

	if (totalCategoryTokens > 0 && targetUsedCells > 0) {
		let assigned = 0;
		for (let i = 0; i < nonEmpty.length; i++) {
			const cat = nonEmpty[i];
			const share = (cat.tokens / totalCategoryTokens) * targetUsedCells;
			let count = i === nonEmpty.length - 1 ? Math.max(0, targetUsedCells - assigned) : Math.round(share);
			if (count === 0 && cat.tokens > 0 && assigned < targetUsedCells) {
				count = 1;
			}
			count = Math.min(count, targetUsedCells - assigned);
			for (let k = 0; k < count; k++) cells.push(cat.glyph);
			assigned += count;
		}
	}

	while (cells.length < width) {
		cells.push("·");
	}

	const pct = scaleTokens > 0 ? ((breakdown.effectiveTotalTokens / scaleTokens) * 100).toFixed(1) : "0.0";
	const modeTitle = mode === "window" ? "Window" : "Fit";
	const label = `${modeTitle} (${scaleTokens.toLocaleString("en-US")} cap · ${pct}%)`;
	return { scaleTokens, bar: `[${cells.join("")}]`, label };
}

export function formatBreakdownReport(breakdown: ContextBreakdown): string {
	const fmt = (n: number): string => n.toLocaleString("en-US");
	const windowMap = renderUsageBarMap(breakdown, "window", 36);
	const fitMap = renderUsageBarMap(breakdown, "fit", 36);

	const lines: string[] = [
		"Context breakdown",
		`  Total:  ${fmt(breakdown.effectiveTotalTokens)} tokens${breakdown.contextWindow > 0 ? ` / ${fmt(breakdown.contextWindow)} (${((breakdown.effectiveTotalTokens / breakdown.contextWindow) * 100).toFixed(1)}%)` : ""}`,
	];
	if (breakdown.contextWindow > 0) {
		lines.push(`  Free:   ${fmt(breakdown.freeTokens)} tokens`);
	}
	lines.push(
		"",
		`  ${windowMap.label}`,
		`  ${windowMap.bar}`,
		`  ${fitMap.label}`,
		`  ${fitMap.bar}`,
		"",
		"  Categories:",
	);

	for (const cat of breakdown.categories) {
		const pct =
			breakdown.estimatedTotalTokens > 0
				? `${((cat.tokens / breakdown.estimatedTotalTokens) * 100).toFixed(1)}%`
				: "0.0%";
		const suffix = cat.detail ? ` (${cat.detail})` : "";
		lines.push(
			`    ${cat.glyph} ${cat.label.padEnd(22)} ${fmt(cat.tokens).padStart(9)} tok (${pct.padStart(5)})${suffix}`,
		);
	}

	return lines.join("\n");
}
