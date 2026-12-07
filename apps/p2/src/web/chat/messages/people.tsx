// People's messages in the transcript: someone else's message (`Incoming`, one shape for a subagent's,
// another session's and a guest's) and the owner's bubble (`UserMessage`), with Reply on hover or a long press,
// messages cut after about eight lines, and images that never resize the transcript while they load.
import { type CSSProperties, memo, type ReactNode, useContext, useLayoutEffect, useRef, useState } from "react";
import type { ShownImage } from "../../../runtime/conversation/entry-images.ts";
import { referenceParts } from "../../../runtime/files/references.ts";
import { useLongPress } from "../../gestures/long-press.ts";
import { CopyButton } from "../../markdown/Code.tsx";
import { Markdown } from "../../markdown/Markdown.tsx";
import { AlertIcon, BotIcon, ChevronIcon, CommentIcon, PencilIcon, ReplyIcon, UsersIcon } from "../../ui/icons.tsx";
import { Time } from "../../ui/Time.tsx";
import { BranchFrom, OpenConversation, OpenPeerConversation, ReplyTo, RevealEntry } from "../chat-context.ts";
import type { Item } from "../transcript.ts";
import { revealEntry } from "./reveal.ts";

/**
 * How to start a reply to one message: a button that shows on hover (hidden for coarse pointers), and a long press on
 * touch screens. Nothing when replies are off or the item has no entry yet.
 */
export function useReply(entryId: number | undefined, name: string) {
	const reply = useContext(ReplyTo);
	const press = useLongPress(() => {
		if (reply && entryId !== undefined) reply({ entryId, name });
	});
	if (!reply || entryId === undefined) return { button: null, gesture: {} };
	const start = () => reply({ entryId, name });
	return {
		button: (
			<button type="button" className="reply-button" aria-label={`Reply to ${name}`} onClick={start}>
				<ReplyIcon />
			</button>
		),
		gesture: press.handlers,
	};
}

// Items, tools and their images keep their identity while unchanged (transcript.ts), so these memoized components
// skip rendering when a streaming delta changes only the live message.
const Images = memo(function Images({ images }: { images: ShownImage[] }) {
	if (!images.length) return null;
	return (
		<div className="images">
			{images.map((image, index) => (
				<img key={`${image.mimeType}-${index}`} src={image.src} alt="" decoding="async" style={imageBox(image)} />
			))}
		</div>
	);
});

const IMAGE_MAX_HEIGHT = 320;
const imageBoxes = new WeakMap<ShownImage, CSSProperties | undefined>();
/**
 * The box an image takes once loaded (its pixel size within the column's width and `.images img`'s max-height), so
 * loading never resizes the transcript under the reader. Images keep their identity while unchanged: computed once.
 */
function imageBox(image: ShownImage): CSSProperties | undefined {
	if (imageBoxes.has(image)) return imageBoxes.get(image);
	const { width, height } = image;
	const box =
		width === undefined || height === undefined
			? undefined
			: {
					width: `min(100%, ${width}px, ${(IMAGE_MAX_HEIGHT * width) / height}px)`,
					aspectRatio: `${width} / ${height}`,
				};
	imageBoxes.set(image, box);
	return box;
}

/** Height of images whose boxes are known from their headers (`imageBox`), at most `width` wide. */
export function imagesHeight(images: readonly ShownImage[], width: number): number {
	let height = 0;
	for (const image of images) {
		if (image.width !== undefined && image.height !== undefined)
			height +=
				(Math.min(width, image.width, (IMAGE_MAX_HEIGHT * image.width) / image.height) * image.height) /
				image.width;
	}
	return height;
}

/** Whether a message is someone else's (a subagent's, another session's, a guest's): `Incoming`, not a bubble. */
export const incoming = (item: Extract<Item, { type: "user" }>): boolean =>
	Boolean(item.agent || item.peer || item.author?.kind === "guest");

const AGENT_VERBS = { answered: "answered", question: "asks", note: "wrote", failed: "failed" } as const;

/**
 * Someone else's message, one shape for every kind (owner decision: kinds differ only by icon and word, no coloured
 * edges): a header line "icon name · what · time", muted but the name, and the body as Markdown indented under the
 * name, cut after about eight lines with "Show more". The whole header opens where the message came from (a subagent's
 * conversation, another session) and then shows a chevron; the body is text to select, never a link.
 */
export function Incoming({ item }: { item: Extract<Item, { type: "user" }> }) {
	const openConversation = useContext(OpenConversation);
	const openPeer = useContext(OpenPeerConversation);
	const reveal = useContext(RevealEntry);
	const branch = useContext(BranchFrom);
	const guest = item.author?.kind === "guest" ? item.author : undefined;
	const reply = useReply(guest ? item.entryId : undefined, guest?.name ?? "");
	const { agent, peer } = item;
	const sender: { kind: string; icon: ReactNode; name: string; what: string; open?: () => void } = agent
		? {
				kind: "agent",
				icon: agent.intent === "failed" ? <AlertIcon /> : <BotIcon />,
				name: agent.from.name,
				what: AGENT_VERBS[agent.intent],
				open: () => openConversation(agent.from.conversationId),
			}
		: peer
			? {
					kind: "session",
					icon: <CommentIcon />,
					name: peer.title.trim() || "Conversation",
					what: "wrote",
					...(openPeer ? { open: () => openPeer(peer.id) } : {}),
				}
			: {
					kind: "guest",
					icon: <UsersIcon />,
					name: guest?.name ?? "",
					what: item.chat ? "(guest) wrote in chat" : "(guest) wrote",
				};
	// Only what reached the agent can be edited, and a subagent's message is the agent's, not a person's.
	const entryId = item.chat || agent ? undefined : item.entryId;
	const line = (
		<>
			<span className="incoming-icon">{sender.icon}</span>
			<span className="incoming-line">
				<span className="incoming-name">{sender.name}</span> · {sender.what}
				{item.at !== undefined && (
					<>
						{" · "}
						<Time at={item.at} />
					</>
				)}
			</span>
		</>
	);
	return (
		<div className="incoming" data-entry={item.entryId} data-from={sender.kind} data-testid="incoming">
			<div className="incoming-head">
				{sender.open ? (
					<button type="button" className="incoming-from" aria-label={`Open ${sender.name}`} onClick={sender.open}>
						{line}
						<span className="incoming-chevron" aria-hidden="true">
							<ChevronIcon />
						</span>
					</button>
				) : (
					<div className="incoming-from">{line}</div>
				)}
				{branch && entryId !== undefined && (
					<button
						type="button"
						className="edit-button"
						aria-label="Edit"
						title="Edit: continue the session before this message, with its text in the composer"
						onClick={() => branch.from(entryId)}
					>
						<PencilIcon />
					</button>
				)}
				{reply.button}
			</div>
			<div className="incoming-content" {...reply.gesture}>
				{item.replyTo && (
					<button
						type="button"
						className="reply-quote"
						title="Show the message this answers"
						onClick={() => item.replyTo && void revealEntry(item.replyTo.entryId, reveal)}
					>
						<ReplyIcon size={12} />
						<strong>{item.replyTo.name}</strong> {item.replyTo.excerpt}
					</button>
				)}
				<Clamped text={item.text}>
					{agent?.intent === "failed" ? (
						<div className="incoming-plain">{item.text}</div>
					) : (
						<Markdown text={formatPlainReferences(item.text, item.attachmentIds)} />
					)}
				</Clamped>
				{item.files.length > 0 && (
					<div className="bubble-files">
						{item.files.map((file) => (
							<span key={file}>{file}</span>
						))}
					</div>
				)}
				<Images images={item.images} />
				{item.note && <div className="bubble-note">{item.note}</div>}
			</div>
		</div>
	);
}

/** A body cut after about eight lines, with "Show more" when it is longer; `text` names what it shows. */
function Clamped({ text, children }: { text: string; children: ReactNode }) {
	const body = useRef<HTMLDivElement>(null);
	const [long, setLong] = useState(false);
	const [open, setOpen] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the text changes.
	useLayoutEffect(() => {
		const element = body.current;
		if (!element || open) return;
		const measure = () => setLong(element.scrollHeight > element.clientHeight + 1);
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [text, open]);
	return (
		<>
			<div className={`incoming-body ${open ? "" : "clamped"}`} ref={body}>
				{children}
			</div>
			{long && (
				<button type="button" className="incoming-more" aria-expanded={open} onClick={() => setOpen(!open)}>
					{open ? "Show less" : "Show more"}
				</button>
			)}
		</>
	);
}

/** Predicate accepting only a message's real attachment IDs so pasted look-alikes stay plain text. */
function knownAttachments(attachmentIds: readonly string[] | undefined): (id: string) => boolean {
	if (!attachmentIds?.length) return () => false;
	const ids = new Set(attachmentIds);
	return (id) => ids.has(id);
}

/** `text` with only real attachment references shown as `[label]`; look-alike links stay literal text. */
function formatPlainReferences(text: string, attachmentIds: readonly string[] | undefined): string {
	return referenceParts(text, knownAttachments(attachmentIds))
		.map((part) => (part.kind === "text" ? part.text : `[${part.label}]`))
		.join("");
}

/** A person's text with each real file reference shown as the file's name, where the message placed it. */
function MessageText({ text, attachmentIds }: { text: string; attachmentIds: readonly string[] | undefined }) {
	return referenceParts(text, knownAttachments(attachmentIds)).map((part) =>
		part.kind === "text" ? (
			part.text
		) : (
			<span key={part.start} className="message-ref" title={part.label}>
				<span>{part.label}</span>
			</span>
		),
	);
}

/** The owner's message (or an input without an author): a bubble. People's messages can be replied to. */
export function UserMessage({ item }: { item: Extract<Item, { type: "user" }> }) {
	const reveal = useContext(RevealEntry);
	const reply = useReply(item.author ? item.entryId : undefined, item.author?.name ?? "");
	const branch = useContext(BranchFrom);
	// Only what reached the agent can be edited: a chat message (chat mode) is not part of its history.
	const entryId = item.chat ? undefined : item.entryId;
	const edit = branch && entryId !== undefined;
	const text = item.text.trim();
	return (
		<div className={`user ${item.chat ? "chat-message" : ""}`} data-entry={item.entryId}>
			<div className="user-line">
				{reply.button}
				<div className="bubble" {...reply.gesture}>
					{item.replyTo && (
						<button
							type="button"
							className="reply-quote"
							title="Show the message this answers"
							onClick={() => item.replyTo && void revealEntry(item.replyTo.entryId, reveal)}
						>
							<ReplyIcon size={12} />
							<strong>{item.replyTo.name}</strong> {item.replyTo.excerpt}
						</button>
					)}
					{item.author && (
						<div className="speaker">
							{item.author.name}
							{item.chat && " · chat"}
						</div>
					)}
					<MessageText text={item.text} attachmentIds={item.attachmentIds} />
					{item.files.length > 0 && (
						<div className="bubble-files">
							{item.files.map((file) => (
								<span key={file}>{file}</span>
							))}
						</div>
					)}
					<Images images={item.images} />
					{item.note && <div className="bubble-note">{item.note}</div>}
				</div>
			</div>
			{/* Sent messages only: a queued one has neither its entry nor its time yet. */}
			{item.entryId !== undefined && (text || item.at !== undefined || edit) && (
				<div className="message-actions">
					{item.at !== undefined && <Time at={item.at} className="message-time" />}
					{edit && (
						<button
							type="button"
							className="copy"
							aria-label="Edit"
							title="Edit: continue the session before this message, with its text in the composer"
							onClick={() => branch.from(entryId)}
						>
							<PencilIcon />
						</button>
					)}
					{text && <CopyButton text={formatPlainReferences(text, item.attachmentIds)} />}
				</div>
			)}
		</div>
	);
}
