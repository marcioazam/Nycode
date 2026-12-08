// The desktop's top bar (target §21 "The chrome"), Elanor's `Layout.Header` with `TopNavigation`: the wordmark, the app
// switcher (its trigger naming the app drawing the page, else where the page is), the breadcrumb and the View menu on
// the left; the owner's Plugins chip, the connection and the account menu on the right. At home there is no breadcrumb
// and no View menu.

import { Layout, TopNavigation } from "@earendil-works/elanor-react";
import { type PageShown, useMessages } from "@earendil-works/p4/v1/web";
import { AccountMenu } from "../account/account-menu.tsx";
import { WorkspaceSwitcher } from "../contract.web.ts";
import { messages } from "../messages.ts";
import { Breadcrumb, type Crumbs } from "../nav/breadcrumb.tsx";
import { ViewMenu, type ViewMenuChoices } from "../nav/view-menu.tsx";
import type { ChipState } from "./chip-state.ts";
import { ConnectionStatus } from "./connection.tsx";
import { PluginsChip } from "./plugins-chip.tsx";
import styles from "./top-bar.module.css";

/**
 * What a bar shows: what the page shows (the switcher's), whether it is home, where the page is (none at home, while it
 * loads, when denied), its View menu, the owner's Plugins chip.
 */
export type BarProps = {
	readonly page: PageShown;
	readonly home: boolean;
	readonly crumbs: Crumbs | undefined;
	readonly menu: ViewMenuChoices | undefined;
	readonly chip: ChipState;
};

/** The desktop's bar. */
export function TopBar({ page, crumbs, menu, chip }: BarProps) {
	const { t } = useMessages(messages);
	return (
		<Layout.Header data-top-bar="desktop" render={<TopNavigation.Root className={styles.bar} />}>
			<TopNavigation.Identity className={styles.identity}>
				<span className={styles.wordmark}>{t("wordmark")}</span>
				<WorkspaceSwitcher page={page} />
				{crumbs === undefined ? null : <Breadcrumb crumbs={crumbs} />}
				{menu === undefined ? null : <ViewMenu menu={menu} />}
			</TopNavigation.Identity>
			<TopNavigation.Actions className={`${styles.actions} ${styles.boundedActions}`}>
				{chip.kind === "none" ? null : <PluginsChip narrow={false} state={chip} />}
				<ConnectionStatus narrow={false} />
				<AccountMenu />
			</TopNavigation.Actions>
		</Layout.Header>
	);
}
