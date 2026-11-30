/**
 * Prompt-cache breakpoint preservation for `/goal` loops (clean-room).
 *
 * Moves trailing Anthropic `cache_control` or Bedrock `cachePoint` markers off
 * transient `/goal` reminder/continuation messages back onto the last stable block,
 * preserving TTL and never duplicating an existing breakpoint on the target block.
 */

interface CacheControlMarker {
	type?: string;
	ttl?: string;
}

interface ContentBlock {
	type?: string;
	text?: string;
	cache_control?: CacheControlMarker;
	cachePoint?: Record<string, unknown>;
}

interface ProviderMessage {
	role?: string;
	customType?: string;
	content?: string | ContentBlock[];
}

interface ProviderPayload {
	messages?: ProviderMessage[];
}

const TRANSIENT_GOAL_PATTERNS: readonly RegExp[] = [
	/^Goal not yet met \(turn \d+/i,
	/^Goal retry \d+\/\d+/i,
	/^Goal check-in:/i,
	/^\[goal-(?:reminder|continuation)\]/i,
	/^Verify command failed/i,
];

const TRANSIENT_CUSTOM_TYPES = new Set(["goal-reminder", "goal-continuation"]);

/** Whether a text snippet represents a transient `/goal` tail reminder/continuation. */
export function isTransientGoalText(text: string): boolean {
	const trimmed = text.trim();
	return TRANSIENT_GOAL_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function messageText(message: ProviderMessage): string {
	if (typeof message.content === "string") return message.content;
	if (!Array.isArray(message.content)) return "";
	return message.content
		.filter((block) => typeof block?.text === "string")
		.map((block) => block.text as string)
		.join("\n");
}

function isTransientGoalMessage(message: ProviderMessage): boolean {
	if (typeof message.customType === "string" && TRANSIENT_CUSTOM_TYPES.has(message.customType)) {
		return true;
	}
	return isTransientGoalText(messageText(message));
}

function relocateAnthropicCacheControl(messages: ProviderMessage[]): boolean {
	// Locate the last block carrying `cache_control`.
	let markerMsgIdx = -1;
	let markerBlockIdx = -1;
	for (let m = messages.length - 1; m >= 0; m--) {
		const content = messages[m]?.content;
		if (!Array.isArray(content)) continue;
		for (let b = content.length - 1; b >= 0; b--) {
			if (content[b]?.cache_control !== undefined) {
				markerMsgIdx = m;
				markerBlockIdx = b;
				break;
			}
		}
		if (markerMsgIdx >= 0) break;
	}
	if (markerMsgIdx < 0) return false;

	const markerMessage = messages[markerMsgIdx];
	if (!isTransientGoalMessage(markerMessage)) return false;

	const markerBlocks = markerMessage.content as ContentBlock[];
	const marker = markerBlocks[markerBlockIdx].cache_control;
	if (!marker) return false;

	// Find the last stable non-transient content block before `markerMsgIdx`.
	let targetBlock: ContentBlock | undefined;
	for (let m = markerMsgIdx - 1; m >= 0; m--) {
		const candidate = messages[m];
		if (!candidate || isTransientGoalMessage(candidate)) continue;
		if (Array.isArray(candidate.content) && candidate.content.length > 0) {
			for (let b = candidate.content.length - 1; b >= 0; b--) {
				const block = candidate.content[b];
				if (block && !block.cachePoint) {
					targetBlock = block;
					break;
				}
			}
		}
		if (targetBlock) break;
	}

	if (!targetBlock) return false;

	// Remove from the transient tail block; attach to target only if not already marked (no duplication).
	delete markerBlocks[markerBlockIdx].cache_control;
	if (targetBlock.cache_control === undefined) {
		targetBlock.cache_control = { ...marker };
	}
	return true;
}

function relocateBedrockCachePoint(messages: ProviderMessage[]): boolean {
	let markerMsgIdx = -1;
	let markerBlockIdx = -1;
	for (let m = messages.length - 1; m >= 0; m--) {
		const content = messages[m]?.content;
		if (!Array.isArray(content)) continue;
		for (let b = content.length - 1; b >= 0; b--) {
			if (content[b]?.cachePoint !== undefined) {
				markerMsgIdx = m;
				markerBlockIdx = b;
				break;
			}
		}
		if (markerMsgIdx >= 0) break;
	}
	if (markerMsgIdx < 0) return false;

	const markerMessage = messages[markerMsgIdx];
	if (!isTransientGoalMessage(markerMessage)) return false;

	const markerBlocks = markerMessage.content as ContentBlock[];
	const cachePointBlock = markerBlocks[markerBlockIdx];

	// Find the last stable non-transient message with an array content before `markerMsgIdx`.
	let targetBlocks: ContentBlock[] | undefined;
	for (let m = markerMsgIdx - 1; m >= 0; m--) {
		const candidate = messages[m];
		if (!candidate || isTransientGoalMessage(candidate)) continue;
		if (Array.isArray(candidate.content) && candidate.content.length > 0) {
			targetBlocks = candidate.content;
			break;
		}
	}

	if (!targetBlocks) return false;

	markerBlocks.splice(markerBlockIdx, 1);
	const alreadyHasCachePoint = targetBlocks.some((block) => block?.cachePoint !== undefined);
	if (!alreadyHasCachePoint) {
		targetBlocks.push({ cachePoint: { ...cachePointBlock.cachePoint } });
	}
	return true;
}

/**
 * Relocate trailing Anthropic `cache_control` or Bedrock `cachePoint` breakpoints off
 * transient `/goal` messages onto the last stable block. Returns the mutated payload
 * when changed, or `undefined` when untouched.
 */
export function relocateGoalCacheBreakpoints(payload: unknown): unknown {
	if (!payload || typeof payload !== "object") return undefined;
	const p = payload as ProviderPayload;
	if (!Array.isArray(p.messages) || p.messages.length < 2) return undefined;

	const changedAnthropic = relocateAnthropicCacheControl(p.messages);
	const changedBedrock = relocateBedrockCachePoint(p.messages);
	return changedAnthropic || changedBedrock ? payload : undefined;
}
