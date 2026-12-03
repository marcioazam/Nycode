import type { ProviderClassifier } from "../types.ts";

export const nycodeDecisionApi = (): ProviderClassifier => ({
	classify: async (model, context, options) =>
		(await import("./nycode-decision.ts")).classify(model, context, options),
});
