import type { Api, Model } from "@nycode/ai/compat";
import { defaultModelPerProvider } from "../../../../core/models/model-resolver.ts";

export const RADIUS_LOGIN_INTRO = "Radius is a service crafted for Nycode by the builders of Nycode, Earendil Works";

export function isUnknownModel(model: Model<Api> | undefined): boolean {
	return !!model && model.provider === "unknown" && model.id === "unknown" && model.api === "unknown";
}

export function hasDefaultModelProvider(providerId: string): providerId is keyof typeof defaultModelPerProvider {
	// Own keys only: `in` would also find `constructor`, `toString` and other inherited names.
	return Object.hasOwn(defaultModelPerProvider, providerId);
}

export function llamaCppPostLoginGuidance(
	actionLabel: string,
	availableModelCount: number,
): { status?: string; error?: string } {
	return availableModelCount === 0
		? {
				error: `${actionLabel}. No llama.cpp models are available. Use /llama to download or load a model, then /model to select it.`,
			}
		: {
				status: `${actionLabel}. Use /model to select a llama.cpp model.`,
			};
}
