// The data hooks the chat's screens share: the page-wide objects held once by `Main`, the owner's model catalog and
// settings, the transcript pages of a conversation, what this device kept of it, and restored drafts.

import { type Access, BACKGROUND_CONTEXT, type Ref } from "@p2/app/v1";
import {
	type CommandTarget,
	type Detail,
	type Kept,
	loadKept,
	type ModelChoice,
	seedSizes,
	transcriptOf,
	useConnected,
	useHost,
	useObject,
	useOptimisticCall,
	useReadable,
	useStatus,
} from "@p2/app/v1/web";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { Drafts } from "../../drafts/contract.ts";
import type { Envs } from "../../envs/contract.ts";
import type { Models } from "../../models/contract.ts";
import type { ResourceSnapshot } from "../../models/store/resources.ts";
import type { Session, Sessions } from "../../sessions/contract.ts";
import type { SessionStatus } from "../../status/contract.ts";
import type { Child, Subagents } from "../../subagents/contract.ts";
import { type Chat, conversationTargetId } from "../contract.ts";
import { RestoredDraftClaimer } from "../drafts/restored-drafts.ts";

/**
 * The page-wide objects the conversation screens read, held once by `Main`: a screen is keyed by its conversation, so
 * holding them in it would hold them anew, and receive their whole state again, at every switch.
 */
export type PageObjects = {
	readonly sessions: Ref<typeof Sessions> | undefined;
	readonly access: Ref<typeof Access> | undefined;
	readonly subagents: Ref<typeof Subagents> | undefined;
	readonly status: Ref<typeof SessionStatus> | undefined;
	/** The owner's only. */
	readonly models: Ref<typeof Models> | undefined;
	/** The owner's only. */
	readonly envs: Ref<typeof Envs> | undefined;
};

export const PageObjectsContext = createContext<PageObjects | undefined>(undefined);

export function usePageObjects(): PageObjects {
	const objects = useContext(PageObjectsContext);
	if (objects === undefined) throw new Error("usePageObjects outside Main");
	return objects;
}

/**
 * The owner's model catalog and settings, with the default model as just chosen: `setDefault` shows the choice as the
 * default at once (the picker's mark) and rolls back if the server refuses it.
 */
export function useModelResources(fail: (error: unknown) => void) {
	const { models } = usePageObjects();
	const [resources, guess] = useOptimisticCall(
		useReadable(models?.resources),
		(snapshot, choice: ModelChoice) =>
			snapshot && {
				...snapshot,
				settings: { ...snapshot.settings, defaultModel: choice.model, thinkingLevel: choice.thinkingLevel },
			},
		fail,
	);
	const setDefault = (choice: ModelChoice) => {
		if (models)
			guess(choice, () =>
				models.setDefault({ ...choice.model, thinkingLevel: choice.thinkingLevel }, BACKGROUND_CONTEXT),
			);
	};
	return [resources, setDefault] as const;
}

/** Where this device remembers settings.json's `detail` (the owner's), for the moment before the settings arrive. */
const DETAIL_KEY = "p2-detail";
const detailOf = (value: unknown): Detail | undefined =>
	value === 1 || value === 2 || value === 3 || value === 4 ? value : undefined;

/**
 * settings.json's `detail` (undefined: the default): from the owner's settings once they arrive, and until then (each
 * chat holds them anew, a page loads) as this device last saw it, so a chat opens laid out as it will stay instead of
 * regrouping its turns a moment later.
 */
export function useDetail(resources: ResourceSnapshot | undefined): Detail | undefined {
	// null: the settings arrived and name no level (the default).
	const known = resources ? (detailOf(resources.settings.detail) ?? null) : undefined;
	useEffect(() => {
		if (known === undefined) return;
		try {
			localStorage.setItem(DETAIL_KEY, known === null ? "" : String(known));
		} catch {
			// Storage unavailable (private mode): only this page's later chats lose it.
		}
	}, [known]);
	if (known !== undefined) return known ?? undefined;
	try {
		return detailOf(Number(localStorage.getItem(DETAIL_KEY)));
	} catch {
		return undefined;
	}
}

/** The viewed conversation's transcript (see `TranscriptStore`), and its store. */
export function useTranscriptPages(key: string, chat: Ref<typeof Chat> | undefined) {
	const host = useHost();
	const store = chat
		? transcriptOf(host, key, { view: chat.view, entries: (query) => chat.entries(query, BACKGROUND_CONTEXT) })
		: undefined;
	const subscribe = useCallback((onChange: () => void) => store?.subscribe(onChange) ?? (() => {}), [store]);
	const read = useCallback(() => store?.value, [store]);
	return [useSyncExternalStore(subscribe, read, read), store] as const;
}

/**
 * What this device kept of conversation `key` (conversation-cache.ts), once loaded; only for the owner. Its measured row
 * heights seed the transcript's, so the kept transcript opens where it was laid out.
 */
export function useKept(key: string, owner: boolean): Kept | undefined {
	const [kept, setKept] = useState<{ key: string; value: Kept | undefined }>();
	useEffect(() => {
		if (!owner) return;
		let current = true;
		void loadKept(key).then((value) => {
			if (!current) return;
			if (value) seedSizes(key, value.sizes);
			setKept({ key, value });
		});
		return () => {
			current = false;
		};
	}, [key, owner]);
	return kept?.key === key ? kept.value : undefined;
}

/**
 * Inputs of this author withdrawn by someone else (Stop, a queue edit) come back into the composer. Each is
 * claimed once, so only one of the author's tabs gets it.
 */
export function useRestoredDrafts(
	sessionId: string,
	conversationId: number,
	participant: boolean,
	restore: (texts: readonly string[]) => void,
	onError?: (error: unknown) => void,
): void {
	const drafts = useObject(Drafts, participant ? { session: sessionId, conversation: conversationId } : undefined);
	const status = useStatus(drafts);
	const pending = useReadable(drafts?.drafts);
	const connected = useConnected();
	const restoreRef = useRef(restore);
	restoreRef.current = restore;
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;
	const claimer = useMemo(
		() =>
			drafts
				? new RestoredDraftClaimer({
						claim: (ids) => drafts.claim({ ids: [...ids] }, BACKGROUND_CONTEXT),
						restore: (texts) => restoreRef.current(texts),
						onError: (error) => onErrorRef.current?.(error),
					})
				: undefined,
		[drafts],
	);
	useEffect(() => {
		if (!claimer) return;
		const onVisible = () => {
			if (document.visibilityState === "visible") claimer.retry();
		};
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			document.removeEventListener("visibilitychange", onVisible);
			claimer.stop();
		};
	}, [claimer]);
	useEffect(() => {
		claimer?.observe(status === "live" ? pending : undefined);
	}, [claimer, status, pending]);
	useEffect(() => {
		if (connected && status === "live") claimer?.retry();
	}, [claimer, connected, status]);
}

/**
 * What the command menu acts on while a conversation shows: a subagent's conversation, else the session while its own
 * conversation shows; nothing for a one-shot agent (read-only) or before the session and its subagents are known.
 */
export function viewTarget(
	session: Session | undefined,
	conversation: number,
	child: Child | undefined,
): CommandTarget | undefined {
	if (!session || child?.kind === "agent") return undefined;
	if (child)
		return {
			type: "conversation",
			id: conversationTargetId(session.id, conversation),
			kind: "Conversation",
			label: child.name,
		};
	return session.main === conversation
		? { type: "session", id: session.id, kind: "Session", label: session.title }
		: undefined;
}
