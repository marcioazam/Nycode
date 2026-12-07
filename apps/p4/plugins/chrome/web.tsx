// The chrome plugin's web facet: the page's root (`PageRoot`, the frame), the components it offers (the app switcher,
// the top bar's slot), its texts, and the page's holds it brings: `Me`, Nycode (the switcher's Nycode entry), what the app
// switcher reaches (the person's places, each one's path and the roots of anchored apps below it) and the owner's
// `control.plugins` (the Plugins chip), held from the page's start for its life.

import { defineFacet, Translations } from "@earendil-works/p4/v1";
import { Components, componentOf, PageRoot, pageHold, useMe, useWorkspace } from "@earendil-works/p4/v1/web";
import { TopBarSlot, WorkspaceSwitcher } from "./contract.web.ts";
import { Frame } from "./frame/frame.tsx";
import { messages } from "./messages.ts";
import { AppReach } from "./switcher/app-reach.tsx";
import { WorkspaceSwitcherPart } from "./switcher/workspace-switcher.tsx";
import { OwnerPluginsHold } from "./top-bar/plugins-chip.tsx";
import { TopBarSlotPart } from "./top-bar/top-bar-slot.tsx";

export default defineFacet((_host, self) => {
	self.contribute(PageRoot, Frame);
	self.contribute(Components, [
		componentOf(WorkspaceSwitcher, WorkspaceSwitcherPart),
		componentOf(TopBarSlot, TopBarSlotPart),
	]);
	self.contribute(Translations, messages.translations);
	pageHold(self, MeHold);
	pageHold(self, NycodeHold);
	pageHold(self, AppReach);
	pageHold(self, OwnerPluginsHold);
});

/** Who the person is, held for the page's life (the account menu, the owner's chip, every `useMe`). */
function MeHold() {
	useMe();
	return null;
}

/** Nycode, held for the page's life (the switcher's Nycode entry, also where no app is reached). */
function NycodeHold() {
	useWorkspace();
	return null;
}
