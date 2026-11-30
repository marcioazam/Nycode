/**
 * Observe-only PayloadGuard for `context_with_system` and `before_provider_request`.
 * Never mutates outgoing provider payloads; redacts base64 image data and opaque thinking signatures
 * before retaining any snapshot in RAM.
 */

import { estimateTokensFromChars } from "./breakdown.ts";

export type ProviderPayloadApi =
	| "anthropic-messages"
	| "openai-completions"
	| "openai-responses"
	| "unknown-payload-shape";

export type PayloadDiffItem =
	| { readonly kind: "payload-tool-change"; readonly toolName: string; readonly deltaTokens: number }
	| { readonly kind: "payload-message-change"; readonly index: number; readonly deltaTokens: number }
	| { readonly kind: "payload-unsupported-api"; readonly api: string };

export interface CacheMarkerSummary {
	readonly count: number;
	readonly types: readonly string[];
}

export interface PayloadMetrics {
	readonly api: ProviderPayloadApi;
	readonly model: string;
	readonly messageCount: number;
	readonly toolCount: number;
	readonly systemChars: number;
	readonly totalChars: number;
	readonly estimatedTokens: number;
	readonly cacheMarkers: CacheMarkerSummary;
	readonly redactedImages: number;
	readonly redactedSignatures: number;
}

export interface PayloadObservation {
	readonly id: number;
	readonly capturedAt: number;
	readonly metrics: PayloadMetrics;
	readonly preview: unknown;
	readonly diffs: readonly PayloadDiffItem[];
}

export interface ContextBaseline {
	readonly capturedAt: number;
	readonly messageCount: number;
	readonly messageTokenCounts: readonly number[];
	readonly toolNames: readonly string[];
}

const SIGNATURE_KEYS = new Set(["thinkingSignature", "thoughtSignature", "textSignature", "signature"]);
const DATA_URI_BASE64_PATTERN = /^data:image\/[^;]+;base64,/i;
const MAX_PREVIEW_STRING_CHARS = 240;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Redacts base64 image payloads and opaque thinking/text signatures from an arbitrary JSON structure.
 * Returns a fresh sanitized copy without mutating the input.
 */
export function sanitizeForObservation(
	value: unknown,
	counters: { images: number; signatures: number } = { images: 0, signatures: 0 },
	depth = 0,
): unknown {
	if (depth > 20) return "<max-depth>";
	if (typeof value === "string") {
		if (DATA_URI_BASE64_PATTERN.test(value)) {
			counters.images++;
			return `<image-base64-redacted:${value.length}>`;
		}
		if (value.length > MAX_PREVIEW_STRING_CHARS) {
			return `${value.slice(0, MAX_PREVIEW_STRING_CHARS)}…(${value.length} chars)`;
		}
		return value;
	}
	if (Array.isArray(value)) {
		return value.map((item) => sanitizeForObservation(item, counters, depth + 1));
	}
	if (!isRecord(value)) {
		return value;
	}

	const typeField = typeof value.type === "string" ? value.type : "";
	const out: Record<string, unknown> = {};

	for (const [key, entry] of Object.entries(value)) {
		if (SIGNATURE_KEYS.has(key) && typeof entry === "string") {
			counters.signatures++;
			out[key] = `<signature-redacted:${entry.length}>`;
			continue;
		}
		if (
			key === "data" &&
			typeof entry === "string" &&
			(typeField === "image" ||
				typeField === "base64" ||
				typeof value.mimeType === "string" ||
				typeof value.media_type === "string")
		) {
			counters.images++;
			out[key] = `<image-base64-redacted:${entry.length}>`;
			continue;
		}
		if (key === "url" && typeof entry === "string" && DATA_URI_BASE64_PATTERN.test(entry)) {
			counters.images++;
			out[key] = `<image-base64-redacted:${entry.length}>`;
			continue;
		}
		out[key] = sanitizeForObservation(entry, counters, depth + 1);
	}

	return out;
}

export function detectPayloadApi(payload: unknown): ProviderPayloadApi {
	if (!isRecord(payload)) return "unknown-payload-shape";
	if (
		Array.isArray(payload.input) &&
		(typeof payload.instructions === "string" || "reasoning" in payload || "store" in payload || "model" in payload)
	) {
		return "openai-responses";
	}
	if (Array.isArray(payload.messages)) {
		if (
			typeof payload.anthropic_version === "string" ||
			Array.isArray(payload.system) ||
			typeof payload.system === "string" ||
			typeof payload.max_tokens === "number"
		) {
			if (
				!("choices" in payload) &&
				(typeof payload.system === "string" ||
					Array.isArray(payload.system) ||
					typeof payload.max_tokens === "number")
			) {
				// Distinguish Anthropic vs OpenAI completions when system is top-level or anthropic markers exist.
				if (
					typeof payload.system === "string" ||
					Array.isArray(payload.system) ||
					typeof payload.anthropic_version === "string"
				) {
					return "anthropic-messages";
				}
			}
		}
		return "openai-completions";
	}
	return "unknown-payload-shape";
}

function collectCacheMarkers(value: unknown, found: Set<string>, state: { count: number }, depth = 0): void {
	if (depth > 16 || value === null || value === undefined) return;
	if (Array.isArray(value)) {
		for (const item of value) collectCacheMarkers(item, found, state, depth + 1);
		return;
	}
	if (!isRecord(value)) return;
	for (const [key, entry] of Object.entries(value)) {
		if (key === "cache_control" && entry !== undefined && entry !== null) {
			state.count++;
			const ccType = isRecord(entry) && typeof entry.type === "string" ? entry.type : "cache_control";
			found.add(ccType);
		} else if (key === "prompt_cache_key" || key === "prompt_cache_retention" || key === "cachedContent") {
			if (entry !== undefined && entry !== null) {
				state.count++;
				found.add(key);
			}
		} else if (typeof entry === "object" && entry !== null) {
			collectCacheMarkers(entry, found, state, depth + 1);
		}
	}
}

function extractToolNames(payload: Record<string, unknown>): string[] {
	if (!Array.isArray(payload.tools)) return [];
	const names: string[] = [];
	for (const tool of payload.tools) {
		if (!isRecord(tool)) continue;
		if (typeof tool.name === "string") {
			names.push(tool.name);
		} else if (isRecord(tool.function) && typeof tool.function.name === "string") {
			names.push(tool.function.name);
		}
	}
	return names;
}

function extractMessageList(payload: Record<string, unknown>, api: ProviderPayloadApi): readonly unknown[] {
	if (api === "openai-responses" && Array.isArray(payload.input)) {
		return payload.input;
	}
	if (Array.isArray(payload.messages)) {
		return payload.messages;
	}
	return [];
}

function safeJsonLength(value: unknown): number {
	try {
		return JSON.stringify(value).length;
	} catch {
		return 0;
	}
}

function shallowCloneContainers(value: unknown, depth = 0): unknown {
	if (depth > 20 || value === null || typeof value !== "object") return value;
	if (Array.isArray(value)) {
		return value.map((item) => shallowCloneContainers(item, depth + 1));
	}
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
		out[k] = shallowCloneContainers(v, depth + 1);
	}
	return out;
}

/**
 * Strictly observe-only guard that records `context_with_system` baselines and
 * asynchronously analyzes `before_provider_request` snapshots without blocking or mutating requests.
 */
export class PayloadGuard {
	private nextId = 1;
	private baseline: ContextBaseline | undefined;
	private latest: PayloadObservation | undefined;
	private pendingTimer: ReturnType<typeof setImmediate> | undefined;

	recordContextBaseline(messages: readonly unknown[], activeToolNames: readonly string[]): void {
		const tokenCounts = messages.map((msg) => {
			const sanitized = sanitizeForObservation(msg);
			return estimateTokensFromChars(safeJsonLength(sanitized));
		});
		this.baseline = {
			capturedAt: Date.now(),
			messageCount: messages.length,
			messageTokenCounts: tokenCounts,
			toolNames: [...activeToolNames],
		};
	}

	/**
	 * Accepts an outgoing provider payload for deferred observe-only inspection.
	 * Never modifies `payload` and never throws.
	 */
	accept(payload: unknown): void {
		try {
			const cloned = shallowCloneContainers(payload);
			const id = this.nextId++;
			const capturedAt = Date.now();
			const baseline = this.baseline;

			if (this.pendingTimer) {
				clearImmediate(this.pendingTimer);
			}
			this.pendingTimer = setImmediate(() => {
				this.pendingTimer = undefined;
				try {
					this.latest = analyzePayloadSnapshot(id, capturedAt, cloned, baseline);
				} catch {
					// Observe-only: swallow analysis failures silently.
				}
			});
		} catch {
			// Observe-only: never break the provider request path.
		}
	}

	/** Synchronously evaluates a payload snapshot (useful in tests or immediate inspection). */
	observeSync(payload: unknown): PayloadObservation {
		const id = this.nextId++;
		const observation = analyzePayloadSnapshot(id, Date.now(), shallowCloneContainers(payload), this.baseline);
		this.latest = observation;
		return observation;
	}

	getLatest(): PayloadObservation | undefined {
		return this.latest;
	}

	getBaseline(): ContextBaseline | undefined {
		return this.baseline;
	}

	clear(): void {
		if (this.pendingTimer) {
			clearImmediate(this.pendingTimer);
			this.pendingTimer = undefined;
		}
		this.baseline = undefined;
		this.latest = undefined;
	}
}

function analyzePayloadSnapshot(
	id: number,
	capturedAt: number,
	clonedPayload: unknown,
	baseline: ContextBaseline | undefined,
): PayloadObservation {
	const counters = { images: 0, signatures: 0 };
	const sanitized = sanitizeForObservation(clonedPayload, counters);
	const api = detectPayloadApi(clonedPayload);
	const markerTypes = new Set<string>();
	const markerState = { count: 0 };
	collectCacheMarkers(clonedPayload, markerTypes, markerState);

	const record = isRecord(clonedPayload) ? clonedPayload : {};
	const model = typeof record.model === "string" ? record.model : "unknown";
	const messages = extractMessageList(record, api);
	const toolNames = extractToolNames(record);

	let systemChars = 0;
	if (typeof record.system === "string") {
		systemChars = record.system.length;
	} else if (Array.isArray(record.system)) {
		systemChars = safeJsonLength(record.system);
	} else if (typeof record.instructions === "string") {
		systemChars = record.instructions.length;
	}

	const totalChars = safeJsonLength(sanitized);
	const diffs: PayloadDiffItem[] = [];

	if (api === "unknown-payload-shape") {
		diffs.push({ kind: "payload-unsupported-api", api });
	} else if (baseline) {
		const baseTools = new Set(baseline.toolNames);
		const payloadTools = new Set(toolNames);
		for (const name of payloadTools) {
			if (!baseTools.has(name)) {
				diffs.push({ kind: "payload-tool-change", toolName: name, deltaTokens: 1 });
			}
		}
		for (const name of baseTools) {
			if (!payloadTools.has(name)) {
				diffs.push({ kind: "payload-tool-change", toolName: name, deltaTokens: -1 });
			}
		}

		const maxLen = Math.max(baseline.messageCount, messages.length);
		for (let i = 0; i < maxLen; i++) {
			const before = baseline.messageTokenCounts[i] ?? 0;
			const after =
				i < messages.length ? estimateTokensFromChars(safeJsonLength(sanitizeForObservation(messages[i]))) : 0;
			const delta = after - before;
			if (Math.abs(delta) >= 20) {
				diffs.push({ kind: "payload-message-change", index: i, deltaTokens: delta });
			}
		}
	}

	return {
		id,
		capturedAt,
		metrics: {
			api,
			model,
			messageCount: messages.length,
			toolCount: toolNames.length,
			systemChars,
			totalChars,
			estimatedTokens: estimateTokensFromChars(totalChars),
			cacheMarkers: {
				count: markerState.count,
				types: [...markerTypes],
			},
			redactedImages: counters.images,
			redactedSignatures: counters.signatures,
		},
		preview: sanitized,
		diffs,
	};
}

export function formatGuardReport(observation: PayloadObservation | undefined): string {
	if (!observation) {
		return "Payload guard: no provider request observed yet in this session.";
	}
	const { metrics, diffs } = observation;
	const lines = [
		"Payload guard (observe-only)",
		`  API shape:     ${metrics.api}`,
		`  Model:         ${metrics.model}`,
		`  Messages:      ${metrics.messageCount}`,
		`  Tools:         ${metrics.toolCount}`,
		`  System chars:  ${metrics.systemChars.toLocaleString("en-US")}`,
		`  Est. payload:  ${metrics.estimatedTokens.toLocaleString("en-US")} tokens`,
		`  Cache markers: ${metrics.cacheMarkers.count}${metrics.cacheMarkers.types.length > 0 ? ` (${metrics.cacheMarkers.types.join(", ")})` : ""}`,
		`  Redacted:      ${metrics.redactedImages} images, ${metrics.redactedSignatures} signatures`,
	];

	if (diffs.length > 0) {
		lines.push("  Late payload diffs:");
		for (const item of diffs) {
			if (item.kind === "payload-tool-change") {
				lines.push(`    - tool ${item.toolName}: ${item.deltaTokens > 0 ? "added" : "removed"}`);
			} else if (item.kind === "payload-message-change") {
				const sign = item.deltaTokens > 0 ? "+" : "";
				lines.push(`    - message[${item.index}]: ${sign}${item.deltaTokens} est. tokens`);
			} else {
				lines.push(`    - unsupported payload shape (${item.api})`);
			}
		}
	} else {
		lines.push("  Late payload diffs: none detected");
	}
	return lines.join("\n");
}
