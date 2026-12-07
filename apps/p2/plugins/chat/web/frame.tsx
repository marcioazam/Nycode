// The chat's frame (`Main`), kept while screens change: the place of a screen's transcript in `.chat`, the dock
// floating over the transcript's bottom, what the dock shows, and the composer's textarea. There is one composer:
// opening the session a new session's first message started keeps it, with its focus (and a phone's keyboard)
// and what was typed meanwhile.

import { type DraftInput, useComposerState } from "@p2/app/v1/web";
import { createContext, type ReactNode, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Composer, type ComposerProps } from "./composer.tsx";

/**
 * What the chat's dock shows for the screen in the frame: a bar above (a subagent's), and the composer's place with the
 * scroll-down button, holding either a bar (read-only, unavailable, connecting) or the queued inputs, the composer
 * and its footer. Absent: nothing below the bar above (a one-shot agent's view).
 */
type DockContent = {
	/** The screen's key (`conversationKey`): an open's focus request goes to the composer of its own screen. */
	readonly screen: string;
	readonly above?: ReactNode;
	readonly composer?: { readonly toBottom?: ReactNode } & (
		| { readonly kind: "bar"; readonly bar: ReactNode }
		| {
				readonly kind: "composer";
				readonly queued?: ReactNode;
				readonly props: ComposerProps;
				readonly footer: ReactNode;
		  }
	);
};

/** The dock's content, set by the screen in the frame after each of its renders. */
class DockContents {
	#content: DockContent | undefined;
	readonly #listeners = new Set<() => void>();
	subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};
	snapshot = (): DockContent | undefined => this.#content;
	set(content: DockContent | undefined): void {
		this.#content = content;
		for (const listener of [...this.#listeners]) listener();
	}
}

/**
 * The chat's frame (`Main`), kept while screens change (the new-session screen, a conversation, another one): the
 * place of a screen's transcript in `.chat`, the dock floating over the transcript's bottom, what the dock shows, and
 * the composer's textarea. There is one composer: opening the session a new session's first message started keeps it,
 * with its focus (and a phone's keyboard) and what was typed meanwhile.
 */
type Frame = {
	readonly view: HTMLDivElement | null;
	readonly dock: HTMLDivElement | null;
	readonly contents: DockContents;
	readonly composer: React.RefObject<DraftInput | null>;
};
const ChatFrame = createContext<Frame | undefined>(undefined);

/**
 * A screen in the chat's frame: `dock` is what the dock shows while it does, and `room` (its transcript's
 * `useChatScroll().dock`) keeps room for the dock. Returns where the transcript goes.
 */
export function useChatScreen(
	dock: DockContent | undefined,
	room?: (dock: HTMLDivElement) => (() => void) | undefined,
): (transcript: ReactNode) => ReactNode {
	const { view, dock: docked, contents } = useFrame();
	// After the transcript's scroller is attached: it is rendered into `view`, a child of this screen.
	useLayoutEffect(() => (view && docked && room ? room(docked) : undefined), [view, docked, room]);
	useLayoutEffect(() => contents.set(dock));
	// The next screen sets its own in the same commit, after this cleanup: the dock never shows nothing in between.
	useLayoutEffect(() => () => contents.set(undefined), [contents]);
	return (transcript) => (view ? createPortal(transcript, view) : null);
}

/** The chat's frame, for a screen in it. */
export function useFrame(): Frame {
	const frame = useContext(ChatFrame);
	if (!frame) throw new Error("Missing the chat frame");
	return frame;
}

/** The dock: what the screen in the frame says, around the one composer. */
export function Dock({ frame, dockRef }: { frame: Frame; dockRef: (element: HTMLDivElement | null) => void }) {
	const content = useSyncExternalStore(frame.contents.subscribe, frame.contents.snapshot);
	const composer = content?.composer;
	const { screenShown } = useComposerState();
	// After the commit that put the screen's composer, or none, in place: the textarea is the one this screen shows.
	useLayoutEffect(() => screenShown(content?.screen), [content, screenShown]);
	// A list page replaces the chat: no chat screen shows, so opening the one shown before waits for it again.
	useLayoutEffect(() => () => screenShown(undefined), [screenShown]);
	return (
		<div className="dock" ref={dockRef}>
			{content?.above}
			{composer && (
				<div className="composer-wrap">
					{composer.toBottom}
					{composer.kind === "bar" ? (
						composer.bar
					) : (
						<>
							{composer.queued}
							<Composer {...composer.props} inputRef={frame.composer} />
							{composer.footer}
						</>
					)}
				</div>
			)}
		</div>
	);
}

export { ChatFrame, DockContents };
export type { DockContent, Frame };
