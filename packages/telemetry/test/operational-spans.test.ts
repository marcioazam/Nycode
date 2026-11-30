import { describe, expect, it } from "vitest";
import {
	createRetrySpanAttributes,
	createSandboxOutcomeAttributes,
	createSkillInvocationAttributes,
	createTelemetryCollector,
	createTypedSpanStarter,
	InMemoryTelemetryContext,
	OPERATIONAL_TELEMETRY_SCHEMA,
	recordStructuredSpan,
} from "../src/index.ts";

describe("operational telemetry attribute builders and structured spans", () => {
	it("builds canonical retry, skill, and sandbox attributes without leaking control characters", () => {
		const retryAttrs = createRetrySpanAttributes({
			attempt: 2.9,
			delayMs: 1499.6,
			layer: "ws",
			operation: "  openai-codex.responses\n",
			decision: "fallback-http",
			statusCode: 429,
		});
		expect(retryAttrs).toEqual({
			"retry.attempt": 2,
			"retry.delay_ms": 1500,
			"retry.layer": "ws",
			"retry.operation": "openai-codex.responses",
			"retry.decision": "fallback-http",
			"http.response.status_code": 429,
		});
		expect(Object.isFrozen(retryAttrs)).toBe(true);

		const skillAttrs = createSkillInvocationAttributes({
			name: "terminal-design\r\n",
			scope: "project",
			invocationType: "slash",
		});
		expect(skillAttrs).toEqual({
			"skill.name": "terminal-design",
			"skill.scope": "project",
			"skill.invocation_type": "slash",
		});

		const sandboxAttrs = createSandboxOutcomeAttributes({
			mode: "bwrap",
			outcome: "denied",
			exitCode: 126,
		});
		expect(sandboxAttrs).toEqual({
			"sandbox.mode": "bwrap",
			"sandbox.outcome": "denied",
			"sandbox.exit_code": 126,
		});
	});

	it("records structured spans into TelemetryCollector and strips sensitive attribute keys", () => {
		const collector = createTelemetryCollector({ maxSpans: 2 });
		const retrySpan = recordStructuredSpan(collector, {
			name: "codex.retry",
			startedMs: 1000,
			endedMs: 1250,
			attributes: {
				...createRetrySpanAttributes({
					attempt: 1,
					delayMs: 250,
					layer: "http",
					operation: "stream",
				}),
				access_token: "secret-access-token",
				refresh_token: "secret-refresh-token",
				authorization: "Bearer secret",
				api_key: "sk-secret",
				prompt: "user secret prompt",
				command: "rm -rf /",
				patch: "*** Begin Patch",
			},
			events: [
				{
					name: "scheduled",
					timeMs: 5,
					attributes: {
						"retry.layer": "http",
						bearer_token: "never-record",
					},
				},
			],
		});

		expect(retrySpan.attributes).toEqual({
			"retry.attempt": 1,
			"retry.delay_ms": 250,
			"retry.layer": "http",
			"retry.operation": "stream",
		});
		expect(retrySpan.events[0]?.attributes).toEqual({
			"retry.layer": "http",
		});
		expect(collector.getSpans()).toHaveLength(1);
		expect(collector.getSpans()[0]).toBe(retrySpan);

		recordStructuredSpan(collector, {
			name: "skill_invocation",
			attributes: createSkillInvocationAttributes({ name: "s1", scope: "user" }),
		});
		recordStructuredSpan(collector, {
			name: "sandbox_outcome",
			attributes: createSandboxOutcomeAttributes({ mode: "seatbelt", outcome: "ok", exitCode: 0 }),
		});

		// Bounded buffer evicts the oldest span when maxSpans is reached.
		expect(collector.getSpans().map((span) => span.name)).toEqual(["skill_invocation", "sandbox_outcome"]);
		collector.clear();
		expect(collector.getSpans()).toEqual([]);
	});

	it("integrates OPERATIONAL_TELEMETRY_SCHEMA with createTypedSpanStarter", async () => {
		const context = new InMemoryTelemetryContext();
		const startSpan = createTypedSpanStarter(context, [OPERATIONAL_TELEMETRY_SCHEMA]);

		await startSpan(
			"retry",
			{
				"retry.attempt": 1,
				"retry.delay_ms": 500,
				"retry.layer": "http",
				"retry.operation": "responses.create",
				"retry.decision": "backoff",
			},
			() => "ok",
		);

		const recorded = context.getSpans();
		expect(recorded).toHaveLength(1);
		expect(recorded[0]?.attributes["retry.attempt"]).toBe(1);
		expect(recorded[0]?.attributes["retry.layer"]).toBe("http");
	});
});
