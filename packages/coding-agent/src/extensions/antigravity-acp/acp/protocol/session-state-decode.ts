import { z } from "zod";

import { AntigravityAcpError } from "./errors.ts";
import type { SessionState } from "./session-state.ts";

// Apart from session-state.ts so zod (a measured startup cost) loads only with connection.ts, on the first provider use.

const valueSchema = z.object({ value: z.string(), name: z.string() });
const selectorBase = { id: z.string(), name: z.string(), category: z.string().nullish() };
const stateSchema = z.object({
	modes: z
		.object({ currentModeId: z.string(), availableModes: z.array(z.object({ id: z.string(), name: z.string() })) })
		.nullish(),
	configOptions: z
		.array(
			z.discriminatedUnion("type", [
				z.object({
					...selectorBase,
					type: z.literal("select"),
					currentValue: z.string(),
					options: z.union([
						z.array(valueSchema),
						z.array(z.object({ group: z.string(), name: z.string(), options: z.array(valueSchema) })),
					]),
				}),
				z.object({ ...selectorBase, type: z.literal("boolean"), currentValue: z.boolean() }),
			]),
		)
		.nullish(),
	models: z
		.object({
			currentModelId: z.string(),
			availableModels: z.array(z.object({ modelId: z.string(), name: z.string() })),
		})
		.nullish(),
});

/** Validate the state we use explicitly, preserving Antigravity's legacy model
 * metadata even when it is absent from the SDK's generated response types. */
export function decodeSessionState(response: unknown): SessionState {
	const parsed = stateSchema.safeParse(response);
	if (!parsed.success) throw new AntigravityAcpError("protocol", "Invalid ACP session configuration");
	// JSON responses cannot contain explicit undefined properties; Zod's optional
	// property inference is broader than the SDK's exact-optional declarations.
	return parsed.data as SessionState;
}
