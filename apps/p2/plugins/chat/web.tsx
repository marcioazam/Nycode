// Main view: the transcript of the open session with its composer, or the new-session screen; the model commands of
// the command menu (commands.tsx). The screens are web/session-chat.tsx and web/new-session.tsx, the frame web/frame.tsx.

import { Access, defineFacet, grantMode, liveWith, serveKeyed } from "@p2/app/v1";
import {
	CommandPages,
	Commands,
	conversationRoute,
	type DraftInput,
	knownMain,
	Slot,
	Slots,
	useNavigation,
	useObject,
	useOwner,
	useReadable,
	useRoute,
	useShareEnded,
} from "@p2/app/v1/web";
import { useEffect, useMemo, useRef, useState } from "react";
import { Envs } from "../envs/contract.ts";
import { Models } from "../models/contract.ts";
import { Sessions } from "../sessions/contract.ts";
import { SessionStatus } from "../status/contract.ts";
import { Subagents } from "../subagents/contract.ts";
import { MODEL_COMMANDS, MODEL_PAGES } from "./commands/commands.tsx";
import { TranscriptEntries } from "./contract.ts";
import { ChatFrame, Dock, DockContents, useChatScreen } from "./web/frame.tsx";
import { PageObjectsContext } from "./web/hooks.ts";
import { NewSession } from "./web/new-session.tsx";
import { SessionChat } from "./web/session-chat.tsx";
import { TopBar } from "./web/topbar.tsx";

/** A guest's share ended: Nycode Mobile clears the view and says so in its toast; nothing reconnects. */
function ShareEnded() {
	const place = useChatScreen(undefined);
	return (
		<>
			<TopBar />
			<button type="button" className="toast">
				This share has ended.
			</button>
			{place(<div className="scroller" />)}
		</>
	);
}

function Main() {
	const nav = useNavigation();
	const route = useRoute();
	const ended = useShareEnded();
	const owner = useOwner();
	const access = useObject(Access, {});
	const sessions = useObject(Sessions, {});
	const subagents = useObject(Subagents, {});
	const status = useObject(SessionStatus, {});
	const models = useObject(Models, owner ? {} : undefined);
	const envs = useObject(Envs, owner ? {} : undefined);
	const objects = useMemo(
		() => ({ sessions, access, subagents, status, models, envs }),
		[sessions, access, subagents, status, models, envs],
	);
	const grant = useReadable(liveWith(access, "grant")?.grant);
	// A guest stays within the sessions shared with it; anywhere else it lands in the one shared or joined last.
	useEffect(() => {
		if (grant && !grantMode(grant, route.session)) void nav.replace(conversationRoute(route, grant.session), route);
	}, [grant, route, nav]);
	// The frame outlives the screens in it: its dock, with the one composer, stays while they change.
	const [view, setView] = useState<HTMLDivElement | null>(null);
	const [dock, setDock] = useState<HTMLDivElement | null>(null);
	const [contents] = useState(() => new DockContents());
	const composer = useRef<DraftInput>(null);
	const frame = useMemo(() => ({ view, dock, contents, composer }), [view, dock, contents]);
	// A short link (`/s/<id>`) opens the session's main conversation as last known here: no hold of conversation 1
	// first and no redirect after the catalog arrives (the conversation view corrects a stale guess).
	const shownConversation = route.session && route.conversation === 1 ? knownMain(route.session) : route.conversation;
	useEffect(() => {
		if (route.session && shownConversation !== route.conversation)
			void nav.replace(conversationRoute(route, route.session, shownConversation), route);
	}, [route, shownConversation, nav]);
	const conversation = route.session && `${route.session}:${shownConversation}`;
	return (
		<PageObjectsContext.Provider value={objects}>
			<ChatFrame.Provider value={frame}>
				{ended ? (
					<ShareEnded />
				) : route.session ? (
					<Slot name="chat-content">
						<Slot name="chat-attribution">
							<SessionChat key={conversation} sessionId={route.session} conversationId={shownConversation} />
						</Slot>
					</Slot>
				) : route.newSession ? (
					<NewSession />
				) : (
					// Home: what a plugin shows there (the Familiar opens its session), else the new-session screen.
					<Slot name="home" fallback={<NewSession />} />
				)}
				{/* The transcript of the screen above goes into the view (`useChatScreen`), the dock floats over its bottom. */}
				<div className="chat">
					<div className="chat-view" ref={setView} />
					<Dock frame={frame} dockRef={setDock} />
				</div>
				{/* Below the chat, per conversation (the bottom terminal panel). */}
				{conversation && !ended && <Slot key={conversation} name="chat-bottom" />}
			</ChatFrame.Provider>
		</PageObjectsContext.Provider>
	);
}

export default defineFacet((host, self) => {
	// The chat plugin defines the transcript's entry displays (chat-mode adds its own): served on the page too.
	serveKeyed(host, TranscriptEntries);
	self.contribute(Slots, { main: Main });
	self.contribute(Commands, MODEL_COMMANDS);
	self.contribute(CommandPages, MODEL_PAGES);
});
