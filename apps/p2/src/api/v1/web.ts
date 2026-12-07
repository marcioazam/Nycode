// p2's plugin API, version 1, for web facets (`@p2/app/v1/web`): the browser runtime (objects as React hooks, slots,
// sheets, navigation) and the shared components and stores of p2's page (chat, drawer, viewers, icons).
export * from "../../runtime/web/web.tsx";
export * from "../../web/activity/api.ts";
export * from "../../web/app/AppLayout.tsx";
export { reportClientError } from "../../web/app/app-boundary.tsx";
export * from "../../web/app/SidePanel.tsx";
export { setTheme, type ThemePreference } from "../../web/app/theme.ts";
export * from "../../web/chat/Chat.tsx";
export * from "../../web/chat/conversation-cache.ts";
export * from "../../web/chat/messages/reveal.ts";
export { useChatScroll } from "../../web/chat/scroll/hook.ts";
export type { ListRow, RowEstimates, RowRange } from "../../web/chat/scroll/rows.ts";
export * from "../../web/chat/transcript.ts";
export * from "../../web/chat/use-chat-scroll.ts";
export * from "../../web/chat/virtual-list.ts";
export { CommandMenu } from "../../web/command-menu/CommandMenu.tsx";
export {
	type KeyBinding,
	listenModifierTap,
	MODIFIER_TAPS,
	type ModifierTap,
	matchesBinding,
} from "../../web/command-menu/keys.ts";
export {
	type CommandMenuActions,
	useCommandMenu,
	useCommandQuery,
	useCommandTarget,
} from "../../web/command-menu/model/context.ts";
export { commandPageLayer, openCommandPage, pushMenu as openCommandMenu } from "../../web/command-menu/model/layers.ts";
export { useCommandMatches } from "../../web/command-menu/model/match.ts";
export {
	type CommandMenuRow,
	type CommandTargetRow,
	useCommandMenuRow,
	useCommandRouteTarget,
	useCommandTargetRow,
} from "../../web/command-menu/model/targets.ts";
export { conversationKey } from "../../web/composer/composer-focus.ts";
export * from "../../web/composer/composer-state.tsx";
export * from "../../web/composer/file-completion.tsx";
export * from "../../web/composer/input-hints.ts";
export * from "../../web/gestures/drag-size.ts";
export * from "../../web/gestures/haptics.ts";
export { type LongPress, type LongPressHandlers, useLongPress } from "../../web/gestures/long-press.ts";
export * from "../../web/kinds/artifact-kinds.ts";
export * from "../../web/kinds/view-kinds.ts";
export * from "../../web/markdown/Code.tsx";
export * from "../../web/markdown/Markdown.tsx";
export * from "../../web/navigation/history.ts";
export * from "../../web/navigation/menu-components.ts";
export * from "../../web/navigation/navigation.ts";
export * from "../../web/navigation/navigation-components.ts";
export * from "../../web/navigation/new-session.tsx";
export * from "../../web/navigation/sidebar.ts";
export * from "../../web/panels/CostPanel.tsx";
export * from "../../web/panels/SessionStats.tsx";
export * from "../../web/panels/SettingsNav.tsx";
export * from "../../web/state/model-choice.ts";
export * from "../../web/state/path-label.ts";
export * from "../../web/state/query-cache.ts";
export * from "../../web/state/reconnect.ts";
export * from "../../web/state/shared-context.ts";
export * from "../../web/ui/ErrorToast.tsx";
export * from "../../web/ui/icons.tsx";
export * from "../../web/ui/NycodeLogo.tsx";
export * from "../../web/ui/Switch.tsx";
export * from "../../web/ui/ThemeButton.tsx";
export * from "../../web/ui/Viewer.tsx";
