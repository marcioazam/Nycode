// Browser component fixture for S07R0-004 (delayed VoiceMode object does not lose an enable tap).
import { type ComponentType, createElement } from "react";
import { createRoot } from "react-dom/client";
import { VoiceMode, VoiceService } from "../../../plugins/voice/contract.ts";
import type { VoiceSettings } from "../../../plugins/voice/engine/types.ts";
import voicePlugin from "../../../plugins/voice/web.tsx";
import type { FacetHost, StoreSelf } from "../../../src/runtime/chord.ts";
import { HostContext, Slots } from "../../../src/runtime/web/web.tsx";
import { ComposerState } from "../../../src/web/composer/composer-state.tsx";

const VOICES = {
	engines: [
		{
			id: "supertonic",
			name: "Supertonic",
			streaming: false,
			sampleRate: 16000,
			voices: [
				{ id: "supertonic-F1", name: "F1" },
				{ id: "supertonic-F2", name: "F2" },
			],
			languages: [
				{ id: "en", name: "English" },
				{ id: "de", name: "Deutsch" },
			],
			defaultLanguage: "en",
		},
	],
	default: { engine: "supertonic", voice: "supertonic-F1", language: "en" },
};

type WatchEvent<T> = { kind: "value"; value: T };

function makeWatchable<T>(initial: T) {
	let current = initial;
	const callbacks = new Set<(event: WatchEvent<T>) => void>();
	return {
		get value() {
			return current;
		},
		set(next: T) {
			current = next;
			for (const cb of callbacks) cb({ kind: "value", value: next });
		},
		async watch() {
			let handler: ((event: WatchEvent<T>) => void) | undefined;
			return {
				get value() {
					return current;
				},
				start(cb: (event: WatchEvent<T>) => void) {
					handler = cb;
					callbacks.add(cb);
				},
				stop() {
					if (handler) callbacks.delete(handler);
				},
			};
		},
	};
}

// Extract VoiceChip from the plugin facet without requiring extra exports.
let VoiceChipComponent: ComponentType | undefined;
voicePlugin.setup(
	{
		serve(_type: unknown, factory: (params: unknown, self: StoreSelf) => unknown) {
			const self = {
				contribute(registry: unknown, entries: Record<string, unknown>) {
					if (registry === Slots && typeof entries["composer:voice"] === "function") {
						VoiceChipComponent = entries["composer:voice"] as ComponentType;
					}
				},
			} as unknown as StoreSelf;
			factory({}, self);
		},
	} as unknown as FacetHost,
	{} as never,
);

if (!VoiceChipComponent) throw new Error("VoiceChip not contributed by voice plugin");

const setCalls: boolean[] = [];
const chooseCalls: VoiceSettings[] = [];

const modeState = makeWatchable<{ kind: "loading" } | { kind: "live" }>({ kind: "loading" });
const modeEnabled = makeWatchable(false);
const modeVoice = makeWatchable<VoiceSettings | null>(null);

// Granted names (ticks and the members they give) are empty while loading, as a reference not yet bound has.
const voiceModeRef = {
	granted: new Set<string>(),
	state: modeState,
	enabled: modeEnabled,
	voice: modeVoice,
	release: () => {},
	set: async ({ enabled }: { enabled: boolean }) => {
		setCalls.push(enabled);
		modeEnabled.set(enabled);
		return null;
	},
	choose: async (choice: VoiceSettings) => {
		chooseCalls.push(choice);
		modeVoice.set(choice);
		return null;
	},
};

// The owner: Access grants no `grant` member (a guest's has it).
const accessRef = {
	granted: new Set<string>(),
	state: makeWatchable({ kind: "live" as const }),
	release: () => {},
};

const serviceRef = {
	granted: new Set<string>(),
	state: makeWatchable({ kind: "live" as const }),
	voices: makeWatchable(VOICES),
	failure: makeWatchable<string | null>(null),
	release: () => {},
};

const idleRef = {
	granted: new Set<string>(),
	state: makeWatchable({ kind: "loading" as const }),
	release: () => {},
};

const host = {
	hold(type: { name: string }) {
		if (type.name === "p2.access") return accessRef;
		if (type === VoiceService || type.name === VoiceService.name) return serviceRef;
		if (type === VoiceMode || type.name === VoiceMode.name) return voiceModeRef;
		return idleRef;
	},
} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

(
	window as unknown as {
		voiceFix: {
			setCalls: boolean[];
			chooseCalls: VoiceSettings[];
			makeModeLive: () => void;
		};
	}
).voiceFix = {
	setCalls,
	chooseCalls,
	makeModeLive: () => {
		voiceModeRef.granted.add("owner").add("choose");
		modeState.set({ kind: "live" });
	},
};

const root = document.createElement("div");
document.body.replaceChildren(root);
createRoot(root).render(
	createElement(
		HostContext.Provider,
		{ value: host },
		createElement(ComposerState, null, createElement(VoiceChipComponent)),
	),
);
