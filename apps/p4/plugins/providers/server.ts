// The providers plugin on the server (target §7, §14, §15): the model provider interface's owner, one kind per nycode-ai
// built-in provider (`model-provider.ts`) over the model providers' store (`model-provider-store.ts`), the sign-in
// flows (one per built-in kind, `credential-flows.ts`) and the people's attempts (`credential-sign-ins.ts`), each model
// provider's account and models (`model-provider-account.ts`, `model-provider-models.ts`), and which model providers
// reach a session's agent or a new session's agents (`session-models.ts`). nycode-ai's providers are declared from the
// built-in list and each loaded at its first use (a sign-in, a request's auth, an account read): the server holds only
// the providers of its model providers.

import { defineFacet, type Provider } from "@earendil-works/p4/v1";
import { loadProvider, thingInterface } from "@earendil-works/p4/v1/server";
import {
	CredentialFlows,
	type ModelDefinitionSource,
	ModelDefinitions,
	type ModelProviderType,
	ModelProviderTypes,
} from "./contract/contract.server.ts";
import { BUILT_IN_MODEL_PROVIDERS, ModelProviderV1 } from "./contract/contract.ts";
import { modelProviderFlow, serveCredentialFlows } from "./credentials/credential-flows.ts";
import { serveCredentialSignIns } from "./credentials/credential-sign-ins.ts";
import { BUILT_IN_PROVIDERS, type BuiltInProvider } from "./model-provider/kinds.ts";
import { serveBuiltInKind } from "./model-provider/model-provider.ts";
import { accountDefinition, serveModelProviderAccount } from "./model-provider/model-provider-account.ts";
import { serveModelProviderModels } from "./model-provider/model-provider-models.ts";
import { serveModelProviderStore } from "./model-provider/model-provider-store.ts";
import { firstByKey } from "./model-provider/registries.ts";
import { serveSessionModels } from "./models/session-models.ts";

export default defineFacet((host, self) => {
	thingInterface(host, ModelProviderV1);
	host.serve(ModelProviderTypes, { compose: firstByKey((type: ModelProviderType) => type.id) });
	host.serve(ModelDefinitions, { compose: firstByKey((source: ModelDefinitionSource) => source.kind) });
	serveCredentialFlows(host);
	serveModelProviderStore(host);
	serveCredentialSignIns(host);
	serveModelProviderAccount(host);
	serveModelProviderModels(host);
	serveSessionModels(host);
	// The kinds are declared from `BUILT_IN_PROVIDERS` (pinned to nycode-ai's providers by a test), each with its type,
	// loaded once per load of this facet at its first use.
	const types: ModelProviderType[] = [];
	const flows = [];
	const definitions: ModelDefinitionSource[] = [];
	for (const [at, Kind] of BUILT_IN_MODEL_PROVIDERS.entries()) {
		const provider: BuiltInProvider = BUILT_IN_PROVIDERS[at]!;
		const type = { id: provider.id, name: provider.name, load: loaderOf(provider.id) };
		serveBuiltInKind(host, Kind, provider);
		types.push(type);
		flows.push(modelProviderFlow(Kind.name, provider, type.load));
		definitions.push({
			kind: Kind.name,
			definition: (thing, model, ctx) => accountDefinition(provider.id, thing, model, ctx),
		});
	}
	self.contribute(ModelProviderTypes, types);
	self.contribute(CredentialFlows, flows);
	self.contribute(ModelDefinitions, definitions);
});

/**
 * Loads nycode-ai's built-in provider `id` at the first call, and answers the same provider after it; callers while it
 * loads share the load, and a failed load is forgotten, so the next call tries again (as the worker's request code).
 */
function loaderOf(id: string): () => Promise<Provider> {
	let loaded: Promise<Provider> | undefined;
	return () => {
		if (loaded === undefined) {
			const loading = builtIn(id);
			loaded = loading;
			loading.catch(() => {
				if (loaded === loading) loaded = undefined;
			});
		}
		return loaded;
	};
}

/** nycode-ai's built-in provider `id`, loaded (the kinds are declared from nycode-ai's list: it has one). */
async function builtIn(id: string): Promise<Provider> {
	const provider = await loadProvider(id);
	if (provider === undefined) throw new Error(`providers: nycode-ai has no provider ${id}`);
	return provider;
}
