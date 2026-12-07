// Browser fixture for Batch C: S07G2R2-001 (EnvsPanel failed first save), S07R1-3 (LinkSheet server error keying),
// and S07R3-12 (ChatModeChip preserving replyTo across transient link drop).
import { type ComponentType, createElement } from "react";
import { createRoot } from "react-dom/client";
import chatModePlugin from "../../../plugins/chat-mode/web.tsx";
import type { Binding, BotView, ServerDetails } from "../../../plugins/discord/contract.ts";
import { HeldDiscord } from "../../../plugins/discord/relay/held.ts";
import { LinkSheet } from "../../../plugins/discord/ui/LinkSheet.tsx";
import type { EnvSummary } from "../../../plugins/envs/contract.ts";
import type { EnvConfig } from "../../../plugins/envs/manager/schema.ts";
import { EnvsPanel } from "../../../plugins/envs/ui/EnvsPanel.tsx";
import { getNavigation, HOME, HostContext, useRoute } from "../../../src/runtime/web/web.tsx";
import { ComposerState, useComposerState } from "../../../src/web/composer/composer-state.tsx";

type Listener<T> = (call: { kind: "value"; value: T }) => Promise<void>;

function mutableWatchable<T>(initial: T) {
	let current = initial;
	const listeners = new Set<Listener<T>>();
	return {
		get value() {
			return current;
		},
		set(next: T) {
			current = next;
			for (const listener of [...listeners]) void listener({ kind: "value", value: next });
		},
		watch: async () => ({
			get value() {
				return current;
			},
			start: (listener: Listener<T>) => {
				listeners.add(listener);
			},
			stop: () => {
				listeners.clear();
			},
		}),
	};
}

const params = new URLSearchParams(location.search);
const mode = params.get("mode") ?? "envs";
const root = document.createElement("div");
document.body.replaceChildren(root);

if (mode === "envs") {
	const envsWatch = mutableWatchable<readonly EnvSummary[]>([]);
	const failureWatch = mutableWatchable<string | null>(null);
	const stateWatch = mutableWatchable<{ kind: "live" }>({ kind: "live" });
	let failNextSave = true;
	const saved: { name: string; config: EnvConfig }[] = [];

	(
		window as unknown as {
			panelTest: {
				setFailNextSave(value: boolean): void;
				saved: { name: string; config: EnvConfig }[];
				locator(): string | undefined;
			};
		}
	).panelTest = {
		setFailNextSave(value: boolean) {
			failNextSave = value;
		},
		saved,
		locator() {
			const sheet = getNavigation().route.layers.findLast(
				(layer) => layer.kind === "sheet" && layer.name === "envs",
			);
			return sheet?.kind === "sheet" ? sheet.locator : undefined;
		},
	};

	const service = {
		variant: "owner",
		state: stateWatch,
		release: () => {},
		envs: envsWatch,
		failure: failureWatch,
		save: async ({ name, config }: { name: string; config: EnvConfig }) => {
			if (failNextSave) throw new Error("Environment name must be lowercase");
			saved.push({ name, config });
			envsWatch.set([...envsWatch.value.filter((entry) => entry.name !== name), { name, config, sessions: 0 }]);
		},
		remove: async () => {},
		test: async () => ({ ok: true, message: "ok" }),
		sandboxStatus: async () => ({ state: "stopped" as const }),
		sandboxStart: async () => ({ state: "running" as const }),
		sandboxStop: async () => ({ state: "stopped" as const }),
		sandboxResetDisk: async () => ({ state: "stopped" as const }),
		key: async () => ({ publicKey: null }),
		generateKey: async () => ({ publicKey: "ssh-ed25519 AAAA", identityFile: "/tmp/key" }),
		uploadKey: async () => ({ publicKey: "ssh-ed25519 AAAA", identityFile: "/tmp/key" }),
		secrets: async () => [],
	};

	const emptyRegistry = new Map();
	const host = {
		hold: () => service,
		registry: async () => ({
			value: emptyRegistry,
			watch: async () => ({ value: emptyRegistry, start: () => {}, stop: () => {} }),
		}),
	} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

	void getNavigation().replace({ ...HOME, layers: [{ kind: "sheet", name: "envs", locator: "" }] });

	function EnvsHarness() {
		const route = useRoute();
		const sheet = route.layers.findLast((layer) => layer.kind === "sheet" && layer.name === "envs");
		const env = sheet?.kind === "sheet" ? sheet.locator : undefined;
		return createElement(EnvsPanel, { ...(env === undefined ? {} : { env }), onClose: () => {} });
	}

	createRoot(root).render(createElement(HostContext.Provider, { value: host }, createElement(EnvsHarness)));
} else if (mode === "discord") {
	const bindingsWatch = mutableWatchable<readonly Binding[]>([]);
	const botsWatch = mutableWatchable<readonly BotView[]>([
		{
			id: "bot1",
			status: {
				state: "connected",
				user: "pixi#1234",
				applicationId: "app1",
				inviteUrl: "https://discord.example/invite",
				guilds: [
					{ id: "gA", name: "Server A" },
					{ id: "gB", name: "Server B" },
				],
			},
		},
	]);
	const sessionsWatch = mutableWatchable<readonly { id: string; title?: string }[]>([]);
	const envsWatch = mutableWatchable<readonly EnvSummary[]>([
		{ name: "box1", config: { type: "gondolin", host: "ssh1" }, sessions: 0 },
	]);
	const liveState = mutableWatchable<{ kind: "live" }>({ kind: "live" });

	let gACalls = 0;
	let resolveSecondGA: ((value: ServerDetails) => void) | undefined;

	(
		window as unknown as {
			panelTest: {
				gACalls(): number;
				resolveSecondGA(): void;
			};
		}
	).panelTest = {
		gACalls: () => gACalls,
		resolveSecondGA: () => {
			resolveSecondGA?.({ channels: [{ id: "cA", name: "general-a" }], roles: [] });
		},
	};

	const discord = {
		variant: "owner",
		state: liveState,
		release: () => {},
		bindings: bindingsWatch,
		bots: botsWatch,
		mcpServers: async () => [],
		server: ({ guild }: { bot: string; guild: string }): Promise<ServerDetails> => {
			if (guild === "gA") {
				gACalls++;
				if (gACalls === 1) return Promise.reject(new Error("Server A load failed"));
				return new Promise((resolve) => {
					resolveSecondGA = resolve;
				});
			}
			return Promise.resolve({
				channels: [{ id: "cB", name: "general-b" }],
				roles: [{ id: "rB", name: "team-b" }],
			});
		},
		link: async () => {},
		updateLink: async () => {},
		unlink: async () => {},
	};
	const sessions = { variant: "owner", state: liveState, release: () => {}, sessions: sessionsWatch };
	const envs = { variant: "owner", state: liveState, release: () => {}, envs: envsWatch };

	const host = {
		hold: (contract: { name: string }) => {
			if (contract.name.includes("discord")) return discord;
			if (contract.name.includes("sessions")) return sessions;
			return envs;
		},
	} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

	createRoot(root).render(
		createElement(
			HostContext.Provider,
			{ value: host },
			createElement(HeldDiscord.Provider, { value: discord as never }, createElement(LinkSheet, { session: "s1" })),
		),
	);
} else {
	// Extract ChatModeChip from the real chat-mode web facet without changing its exports.
	let ChatModeChip: ComponentType | undefined;
	chatModePlugin.setup(
		{
			serve: (_contract: unknown, factory: (params: unknown, self: unknown) => unknown) => {
				factory(
					{},
					{
						contribute: (_slot: unknown, entry: Record<string, ComponentType>) => {
							if (entry["composer:chat-mode"]) ChatModeChip = entry["composer:chat-mode"];
						},
					},
				);
			},
		} as never,
		{} as never,
	);
	if (!ChatModeChip) throw new Error("Failed to extract ChatModeChip");

	const stateWatch = mutableWatchable<{ kind: "live" | "loading" | "failed" | "ended" }>({ kind: "live" });
	const enabledWatch = mutableWatchable<boolean>(true);
	const nameWatch = mutableWatchable<string>("Nycode");
	const waitingWatch = mutableWatchable<number>(0);

	const modeObject = {
		variant: "owner",
		state: stateWatch,
		release: () => {},
		enabled: enabledWatch,
		name: nameWatch,
		waiting: waitingWatch,
		set: async ({ enabled }: { enabled: boolean }) => {
			enabledWatch.set(enabled);
		},
		rename: async ({ name }: { name: string }) => {
			nameWatch.set(name);
		},
	};
	const host = {
		hold: () => modeObject,
	} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

	void getNavigation().replace({ ...HOME, session: "s1", conversation: 1 });

	let latestComposer: ReturnType<typeof useComposerState> | undefined;
	(
		window as unknown as {
			panelTest: {
				setLinkState(kind: "live" | "loading" | "failed" | "ended"): void;
				setEnabled(enabled: boolean): void;
				setReply(entryId: number, name: string): void;
				snapshot(): { canReply: boolean; replyTo: { entryId: number; name: string } | undefined };
			};
		}
	).panelTest = {
		setLinkState(kind) {
			stateWatch.set({ kind });
		},
		setEnabled(enabled) {
			enabledWatch.set(enabled);
		},
		setReply(entryId, name) {
			latestComposer?.setReplyTo({ entryId, name });
		},
		snapshot() {
			return {
				canReply: latestComposer?.canReply ?? false,
				replyTo: latestComposer?.replyTo,
			};
		},
	};

	const Chip = ChatModeChip;
	function ChatModeHarness() {
		const composer = useComposerState();
		latestComposer = composer;
		const replying = composer.canReply ? composer.replyTo : undefined;
		return createElement(
			"div",
			null,
			createElement(Chip),
			replying ? createElement("div", { className: "composer-replying" }, `Replying to ${replying.name}`) : null,
			createElement(
				"div",
				{ className: "reply-state" },
				JSON.stringify({ canReply: composer.canReply, replyTo: composer.replyTo }),
			),
		);
	}

	createRoot(root).render(
		createElement(
			HostContext.Provider,
			{ value: host },
			createElement(ComposerState, null, createElement(ChatModeHarness)),
		),
	);
}
