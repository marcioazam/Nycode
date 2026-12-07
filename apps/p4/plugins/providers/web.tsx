// The providers plugin's web facet (target §5, §7): the "Model providers" heading of the add dialog (the interface's
// owner's), each built-in kind's page entry (its provider's name as its title, its make step the sign-in form, its
// Settings part), the model picker's component (its token and hooks are `contract.web.ts`'s, `/v1/web`), and its
// texts.

import { defineFacet, Translations } from "@earendil-works/p4/v1";
import { Components, componentOf, interfaceHeading, KeyIcon, thingPage } from "@earendil-works/p4/v1/web";
import { BUILT_IN_MODEL_PROVIDERS, ModelProviderV1 } from "./contract/contract.ts";
import { ModelPicker } from "./contract/contract.web.ts";
import { messages } from "./messages.ts";
import { BUILT_IN_PROVIDERS } from "./model-provider/kinds.ts";
import { ModelPickerView } from "./page/model-picker.tsx";
import { modelProviderSettings } from "./page/model-provider-settings.tsx";
import { signInMake } from "./page/sign-in-form.tsx";

export default defineFacet((_host, self) => {
	interfaceHeading(self, ModelProviderV1, { title: messages.message("modelProviders"), Icon: KeyIcon });
	for (const [at, Kind] of BUILT_IN_MODEL_PROVIDERS.entries()) {
		// The kinds are declared from `BUILT_IN_PROVIDERS`, in its order.
		const { name } = BUILT_IN_PROVIDERS[at]!;
		thingPage(self, Kind, {
			title: messages.message("providerText", name),
			Icon: KeyIcon,
			views: [],
			Make: signInMake(Kind.name, name),
			Settings: modelProviderSettings(Kind.name),
		});
	}
	self.contribute(Components, [componentOf(ModelPicker, ModelPickerView)]);
	self.contribute(Translations, messages.translations);
});
