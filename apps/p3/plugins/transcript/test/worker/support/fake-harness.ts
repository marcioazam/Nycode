// Minimal stand-in harness observations for the follower's replacement tests.

import type { OpenHarness } from "@nycode/p3/v1/worker";

export type Observe = (
	id: unknown,
	observer: { advance(call: unknown, ctx: unknown): void; end(end: unknown): void },
	ctx: unknown,
) => Promise<{ value: unknown; detach(): void }>;

/** A stand-in harness whose Durable has only `observeConversation` (all the follower uses). */
export const fake = (observeConversation: Observe) =>
	({ durable: { observeConversation }, submit: async () => {} }) as unknown as OpenHarness;

/** A view with a marker, to tell which one the transcript shows. */
export const view = (marker: string) => ({ entries: [], marker });

export const at =
	(marker: string): Observe =>
	async () => ({ value: view(marker), detach: () => {} });
