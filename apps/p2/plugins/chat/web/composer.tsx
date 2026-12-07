// The composer: the draft's editor (text with file pills) with send, stop and attachments, and the ways to send
// (Enter, Alt+Enter, the send menu). What a screen's dock shows of it is frame.tsx's.

import {
	ALT_KEY,
	CloseIcon,
	type DraftInput,
	type FileCompletion,
	FileCompletionPopover,
	KeyboardKey,
	KeyboardShortcut,
	Menu,
	moreVerb,
	type PickedFile,
	PlusIcon,
	SendIcon,
	StopIcon,
	useComposerState,
	useLongPress,
	usePointerKind,
} from "@p2/app/v1/web";
import { useEffect, useRef, useState } from "react";
import { DraftEditor } from "../drafts/draft-editor.tsx";

/**
 * The images a paste attaches, or none to leave the paste to the textarea. Plain text wins: Office apps put a rendered
 * picture of the copied cells beside the text, and Chrome on macOS pastes a Finder file as its icon beside its name.
 */
function pastedImages(data: DataTransfer): File[] {
	if (data.getData("text/plain") !== "") return [];
	return [...data.items]
		.filter((item) => item.kind === "file" && item.type.startsWith("image/"))
		.map((item) => item.getAsFile())
		.filter((file) => file !== null)
		.map((file) =>
			// The server infers an upload's image type from its extension; a nameless paste gets one from its type.
			/\.[a-z0-9]+$/i.test(file.name)
				? file
				: new File([file], `pasted-image.${file.type.slice(6).replace("jpeg", "jpg")}`, { type: file.type }),
		);
}

/** Picked files: pills in the draft where their references are; the attach button and pasted images add more. */
export type Attaching = {
	readonly files: readonly PickedFile[];
	readonly add: (files: File[]) => void;
};

/** The composer's attachments from its state. */
export const attachingOf = ({ files, addFiles }: ReturnType<typeof useComposerState>): Attaching => ({
	files,
	add: addFiles,
});

/** One way to send the composer's message: its menu label and what it does. */
export type SendChoice = { readonly label: string; readonly run: () => void };

/**
 * The draft's editor (text with file pills) with send, stop and attachments. Enter (with a fine pointer) and a tap on Send do `send`; Alt+Enter does
 * `alternate` (while a run is busy: a follow-up instead of steering; idle: the message in a new branch). Where there is
 * an alternate, Send also opens a menu of both: a long press (touch), a right-click, the Menu key or Shift+F10,
 * or ArrowUp while it has focus (Elanor's menu). Escape stops a busy run.
 */
export function Composer({
	busy,
	disabled,
	send,
	alternate,
	onStop,
	attaching,
	replying,
	completion,
	inputRef,
	children,
}: {
	busy: boolean;
	disabled: boolean;
	send: SendChoice;
	/** The other way to send, if there is one here. */
	alternate?: SendChoice;
	onStop?: () => void;
	attaching?: Attaching;
	/** The message being answered, shown above the text with a way to drop the reply. */
	replying?: { name: string; onCancel: () => void };
	/** `@` and Tab file completion (p2 addition, src/web/composer/file-completion.tsx); only where a session exists. */
	completion?: FileCompletion;
	inputRef?: React.RefObject<DraftInput | null>;
	children?: React.ReactNode;
}) {
	// The draft straight from the app's composer state, not through the screen's dock content: that arrives a layout
	// effect after a keystroke, so the input rendered the previous text first, which put the caret at the end on every
	// keystroke and broke a phone keyboard's composition (its first tap on Send only closed the keyboard).
	const { draft, setDraft, registerInput, files } = useComposerState();
	// Files travel as references in the text, so a draft with only pills has text too.
	const content = draft.trim() !== "";
	const [choosing, setChoosing] = useState(false);
	const choices = alternate && content && !disabled ? [send, alternate] : undefined;
	const offered = choices !== undefined;
	// The menu closes when its choices go (sent, no way to branch now).
	useEffect(() => {
		if (!offered) setChoosing(false);
	}, [offered]);
	const sendButton = useRef<HTMLButtonElement>(null);
	const press = useLongPress(() => {
		if (offered) setChoosing(true);
	});
	const pointer = usePointerKind();
	// Opened from the keyboard or a mouse, the menu's first item takes the focus (no trigger tells Elanor's menu how it
	// opened); a touch leaves it on the menu.
	const popup = useRef<HTMLDivElement>(null);
	const focusFirst = useRef(false);
	const openFromKeys = () => {
		focusFirst.current = true;
		setChoosing(true);
	};
	return (
		<form
			className="composer"
			onPointerDown={keepComposerFocus}
			onSubmit={(event) => {
				event.preventDefault();
				// A form in a sheet a composer control opened (chat-mode's name) is a React child: its submit bubbles here.
				if (event.target === event.currentTarget) send.run();
			}}
		>
			{replying && (
				<div className="replying">
					<span>
						Replying to <strong>{replying.name}</strong>
					</span>
					<button type="button" aria-label="Cancel reply" onClick={replying.onCancel}>
						<CloseIcon />
					</button>
				</div>
			)}
			{completion && <FileCompletionPopover completion={completion} />}
			<DraftEditor
				draft={draft}
				setDraft={setDraft}
				files={files}
				register={registerInput}
				{...(inputRef ? { inputRef } : {})}
				placeholder={busy ? "Steer the current run…" : "Message Nycode…"}
				onEdit={() => completion?.update()}
				onPaste={(event) => {
					if (!attaching) return;
					const images = pastedImages(event.clipboardData);
					if (!images.length) return;
					event.preventDefault();
					attaching.add(images);
				}}
				onFocus={() => completion?.onFocus()}
				onBlur={() => completion?.onBlur()}
				onCompositionStart={() => completion?.onCompositionStart()}
				onCompositionEnd={() => completion?.onCompositionEnd()}
				onKeyDown={(event) => {
					// An open completion popover owns Enter, Tab, the arrows and Escape (section 8.4).
					if (completion?.onKeyDown(event)) return;
					if (event.key === "Escape" && busy && onStop) {
						event.preventDefault();
						onStop();
						return;
					}
					if (event.key === "Enter" && !event.shiftKey && window.matchMedia("(pointer: fine)").matches) {
						event.preventDefault();
						// Without another way here (a guest, a subagent), Alt+Enter sends as Enter does.
						(event.altKey && alternate && !disabled ? alternate : send).run();
					}
				}}
			/>
			<div className="composer-bar">
				{attaching && (
					<label className="round attach" aria-label="Attach files" title="Attach files">
						<PlusIcon />
						<input
							type="file"
							multiple
							hidden
							onChange={(event) => {
								attaching.add([...(event.target.files ?? [])]);
								event.target.value = "";
							}}
						/>
					</label>
				)}
				{children}
				<span className="spacer" />
				{busy && onStop && (
					<button type="button" className="round stop" aria-label="Stop" onClick={onStop}>
						<StopIcon />
					</button>
				)}
				{choices && (
					// Elanor's menu, opened by Send's own gestures (a trigger would open on the click that sends). It takes the
					// focus and gives it back when it closes.
					<Menu.Root
						open={choosing}
						onOpenChange={setChoosing}
						onOpenChangeComplete={(open) => {
							if (open && focusFirst.current)
								popup.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
							focusFirst.current = false;
						}}
						modal={false}
					>
						<Menu.Portal>
							<Menu.Positioner className="send-menu" anchor={sendButton} side="top" align="end" sideOffset={4}>
								<Menu.Popup ref={popup} className="send-options" aria-label="Ways to send">
									{choices.map((choice, index) => (
										<Menu.Item
											key={choice.label}
											onClick={choice.run}
											// A touch-only device sends with the button, never with Enter (onKeyDown above).
											endAdornment={
												pointer !== "touch" && (
													<KeyboardShortcut>
														{index === 0 ? (
															<KeyboardKey>Enter</KeyboardKey>
														) : (
															<>
																<KeyboardKey>{ALT_KEY}</KeyboardKey>+<KeyboardKey>Enter</KeyboardKey>
															</>
														)}
													</KeyboardShortcut>
												)
											}
										>
											{choice.label}
										</Menu.Item>
									))}
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				)}
				{(!busy || content) && (
					<button
						ref={sendButton}
						type="submit"
						className="round send"
						aria-label="Send"
						title={choices ? `${send.label} (${moreVerb(pointer)} for more)` : send.label}
						disabled={!content || disabled}
						{...(choices ? { "aria-haspopup": "menu" as const, "aria-expanded": choosing } : {})}
						{...press.handlers}
						onContextMenu={(event) => {
							if (!choices) return;
							event.preventDefault();
							// Android's long press fires this too: the press opens the list once, and its touch makes no click.
							if (press.touching()) press.fire();
							else openFromKeys();
						}}
						onKeyDown={(event) => {
							if (!choices || event.key !== "ArrowUp") return;
							event.preventDefault();
							openFromKeys();
						}}
					>
						<SendIcon />
					</button>
				)}
			</div>
		</form>
	);
}

/**
 * Keeps the focus in the composer's textarea when anything in the composer but a text field is pressed: Send and Stop,
 * and the space around them. A press that blurs the textarea closes a phone's keyboard and the page grows back under
 * the finger: a thumb landing a few pixels beside Send (the composer's padding, the bar's gaps) only closed the
 * keyboard, and the second tap sent. The click still fires.
 */
function keepComposerFocus(event: React.PointerEvent<HTMLFormElement>): void {
	// Pointer events target elements, never text nodes.
	const target = event.target as Element;
	// Presses in a sheet a composer control opened (a portal) bubble here in React; they are not in the composer.
	if (!event.currentTarget.contains(target) || target.closest("textarea, input, select, [contenteditable]")) return;
	event.preventDefault();
}

/** The composer's settings from the screen in the frame; the frame owns its textarea (`Frame.composer`). */
export type ComposerProps = Omit<Parameters<typeof Composer>[0], "inputRef">;
