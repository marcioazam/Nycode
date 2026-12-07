// Browser-only component fixture for LinkedView load and in-flight save races (S07R1-2).
import type { SessionLock } from "@p2/app/v1";
import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Binding, Wake } from "../../../plugins/discord/contract.ts";
import { LinkedView } from "../../../plugins/discord/ui/LinkSheet.tsx";

type PendingSave = {
	wake: Wake;
	lock: SessionLock;
	resolve: () => void;
	reject: (error: Error) => void;
};

type Harness = {
	saves: PendingSave[];
	setLock: (next: SessionLock | null | undefined) => void;
	resolveNextSave: (applySaved?: boolean) => void;
};

const initialBinding: Binding = {
	botId: "bot1",
	channelId: "100",
	channelName: "general",
	guildId: "g1",
	guildName: "Guild",
	session: "s1",
	wake: { anyone: false, users: ["123456789"], roles: ["r1"] },
	cursor: null,
	threads: {},
	createdAt: 1,
};

const loadedLock: SessionLock = {
	mcp: ["docs"],
	projectMcp: false,
	instructions: true,
	capabilities: [],
};

const mode = new URLSearchParams(location.search).get("mode");
const saves: PendingSave[] = [];
let updateLock: ((next: SessionLock | null | undefined) => void) | undefined;
let updateBinding: ((next: Binding) => void) | undefined;

const harness: Harness = {
	saves,
	setLock: (next) => updateLock?.(next),
	resolveNextSave: (applySaved = true) => {
		const next = saves.shift();
		if (!next) throw new Error("no pending save");
		if (applySaved) {
			updateBinding?.({ ...initialBinding, wake: next.wake });
			updateLock?.(next.lock);
		}
		next.resolve();
	},
};
(window as unknown as { discordRace: Harness }).discordRace = harness;

function App() {
	const [binding, setBinding] = useState<Binding>(initialBinding);
	const [lock, setLock] = useState<SessionLock | null | undefined>(mode === "unloaded" ? undefined : loadedLock);
	updateBinding = setBinding;
	updateLock = setLock;
	return createElement(LinkedView, {
		binding,
		botName: "pixi#6938",
		connected: true,
		sandbox: "box1",
		lock,
		server: {
			channels: [{ id: "100", name: "general" }],
			roles: [
				{ id: "r1", name: "maintainers" },
				{ id: "r2", name: "helpers" },
			],
		},
		servers: ["docs", "tracker"],
		onSave: (wake, nextLock) =>
			new Promise<void>((resolve, reject) => {
				saves.push({ wake, lock: nextLock, resolve, reject });
			}),
		onUnlink: async () => {},
	});
}

const element = document.createElement("div");
element.className = "sheet-body";
document.body.replaceChildren(element);
createRoot(element).render(createElement(App));
