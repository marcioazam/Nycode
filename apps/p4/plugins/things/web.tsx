// The things plugin's web facet: its page registries and texts (`page-registries.ts`), the page's components behind
// `/v1/web`'s tokens (target §18, §21: Settings, What is here, Who is here, the add dialog, the manage dialog, the from
// label, the Settings button, Who may, the invite dialog, the sheet frame, a person's details, and the views' hosts
// `PageView` and `HostedView`), the views of persons and groups (`things.person`, `things.group`: the person and group
// pages, target §10), and two page holds: the install's default app (`DefaultApp`) held for the page's life, so home
// reads it without a fetch, and the page's view host bound to what the page shows (`PageHostBinding`).

import { DefaultApp, defineFacet } from "@earendil-works/p4/v1";
// `PageHostBinding` through `/v1/web`, not by path: the page's one view host, which every part's `useViewHost` reaches.
import {
	Components,
	componentOf,
	groupView,
	PageHostBinding,
	pageHold,
	personView,
	useHeld,
} from "@earendil-works/p4/v1/web";
import { ShareAndTicks as ShareAndTicksView } from "./access/share-and-ticks.tsx";
import {
	AddThing,
	FromLabel,
	HostedView,
	Invite,
	ManageDialog,
	PageView,
	PersonDetails,
	Settings,
	SettingsButton,
	ShareAndTicks,
	SheetFrame,
	WhatIsHere,
	WhoIsHere,
} from "./contract.web.ts";
import { SettingsButton as SettingsButtonView } from "./page/components/settings-button.tsx";
import { Settings as SettingsView } from "./page/components/settings-view.tsx";
import { WhatIsHere as WhatIsHereView } from "./page/components/what-is-here.tsx";
import { WhoIsHere as WhoIsHereView } from "./page/components/who-is-here.tsx";
import { AddThing as AddThingView } from "./page/dialogs/add-thing.tsx";
import { ManageDialog as ManageDialogView } from "./page/dialogs/manage-dialog.tsx";
import { FramedSheet } from "./page/dialogs/sheet-frame.tsx";
import { servePageRegistries } from "./page/host/page-registries.ts";
import { PageViewPart } from "./page/host/page-view.tsx";
import { FromLabel as FromLabelView } from "./page/parts/from-label.tsx";
import { page } from "./page/texts/page-messages.ts";
import { HostedViewPart } from "./page/views/hosted-view.tsx";
import { GroupView } from "./people/page/group-view.tsx";
import { Invite as InviteView } from "./people/page/invite-dialog.tsx";
import { PersonDetails as PersonDetailsView } from "./people/page/person-details.tsx";
import { PersonView } from "./people/page/person-view.tsx";

export default defineFacet((host, self) => {
	servePageRegistries(host, self);
	self.contribute(Components, [
		componentOf(SheetFrame, FramedSheet),
		componentOf(Settings, SettingsView),
		componentOf(WhatIsHere, WhatIsHereView),
		componentOf(WhoIsHere, WhoIsHereView),
		componentOf(AddThing, AddThingView),
		componentOf(ManageDialog, ManageDialogView),
		componentOf(FromLabel, FromLabelView),
		componentOf(SettingsButton, SettingsButtonView),
		componentOf(ShareAndTicks, ShareAndTicksView),
		componentOf(Invite, InviteView),
		componentOf(PersonDetails, PersonDetailsView),
		componentOf(HostedView, HostedViewPart),
		componentOf(PageView, PageViewPart),
	]);
	personView(self, { view: "things.person", title: page.message("personView"), View: PersonView });
	groupView(self, { view: "things.group", title: page.message("groupView"), View: GroupView });
	pageHold(self, DefaultAppHold);
	pageHold(self, PageHostBinding);
});

/** The install's default app, held for the page's life (home's pick, the switcher's owner item). */
function DefaultAppHold() {
	useHeld(DefaultApp, {});
	return null;
}
