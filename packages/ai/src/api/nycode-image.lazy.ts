import type { ProviderImages } from "../types.ts";

export const nycodeImageApi = (): ProviderImages => ({
	generateImages: async (model, context, options) =>
		(await import("./nycode-image.ts")).generateImages(model, context, options),
});
