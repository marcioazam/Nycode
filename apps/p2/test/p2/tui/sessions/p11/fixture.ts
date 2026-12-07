// The harness of the p11 TUI panel tests: `setup` starts the TUI topology with stub server/worker objects recording
// their calls (a chat with drafts, subagents, chat mode), `ownerStubs` the owner-only server objects (notices, logs,
// envs, ports, sharing, devices), `artifactStubs`/`contentStubs` the artifacts and sent files. Key constants and the
// entry builders the tests share. Used by the p11/*.test.ts files.
import { type ConversationView, type EntryId, type EntryRecord, ROOT_CONVERSATION_ID } from "@nycode/durable";
import type { JsonValue } from "@p2/app/v1";
import { Artifacts } from "../../../../../plugins/artifacts/contract.ts";
import { Chat, type ModelMeta } from "../../../../../plugins/chat/contract.ts";
import chatTui from "../../../../../plugins/chat/tui.ts";
import { ChatMode } from "../../../../../plugins/chat-mode/contract.ts";
import chatModeTui from "../../../../../plugins/chat-mode/tui.ts";
import { Devices } from "../../../../../plugins/devices/contract.ts";
import devicesTui from "../../../../../plugins/devices/tui.ts";
import { Drafts } from "../../../../../plugins/drafts/contract.ts";
import { Envs } from "../../../../../plugins/envs/contract.ts";
import envsTui from "../../../../../plugins/envs/tui.ts";
import { LogNotices, Logs } from "../../../../../plugins/logs/contract.ts";
import logsTui from "../../../../../plugins/logs/tui.ts";
import { Ports } from "../../../../../plugins/ports/contract.ts";
import portsTui from "../../../../../plugins/ports/tui.ts";
import { SentFiles } from "../../../../../plugins/send-file/contract.ts";
import { type Session, Sessions } from "../../../../../plugins/sessions/contract.ts";
import sessionsTui from "../../../../../plugins/sessions/tui.ts";
import { GuestPresence, Sharing } from "../../../../../plugins/sharing/contract.ts";
import sharingTui from "../../../../../plugins/sharing/tui.ts";
import { SessionMetrics, SessionStatus, WorkerControl } from "../../../../../plugins/status/contract.ts";
import statusTui from "../../../../../plugins/status/tui.ts";
import { type Child, SubagentControl, Subagents } from "../../../../../plugins/subagents/contract.ts";
import subagentsTui from "../../../../../plugins/subagents/tui.ts";
import type { Ctx, defineFacet } from "../../../../../src/runtime/chord.ts";
import { tuiCoreFacet } from "../../../../../src/tui/core-commands.ts";
import { type Cell, poll } from "../../../helpers.ts";
import { type Stub, topology } from "../../tui-fixture.ts";

export const ENTER = "\r";
export const DOWN = "\x1b[B";
export const CTRL_D = "\x04";
const META: ModelMeta = {
	provider: "faux",
	modelId: "faux-1",
	name: "Faux",
	contextWindow: 1000,
	reasoning: false,
	thinkingLevels: ["off"],
};
const SESSION: Session = {
	id: "s",
	cwd: "/work",
	title: "Fixture",
	createdAt: 1,
	updatedAt: 1,
	archivedAt: null,
	pinned: false,
	model: { provider: "faux", modelId: "faux-1" },
	thinkingLevel: "off",
	main: 1,
	branches: [],
};
export type Calls = Record<string, unknown[]>;
export const entry = (id: number, record: Omit<EntryRecord, "id" | "conversationId">): EntryRecord =>
	({ id: id as EntryId, conversationId: ROOT_CONVERSATION_ID, ...record }) as EntryRecord;
export const viewOf = (entries: EntryRecord[] = []): ConversationView => ({
	conversation: { id: ROOT_CONVERSATION_ID } as ConversationView["conversation"],
	entries,
	docs: { "nycode.agent": { model: { provider: "faux", modelId: "faux-1" } } } as ConversationView["docs"],
});
export const typed = (send: (data: string) => void, text: string) => {
	for (const char of text) send(char);
};

function fixture(
	calls: Calls,
	options: {
		views?: (conversation: number) => ConversationView;
		children?: Child[];
		chatMode?: boolean;
		/** Chat as a view-only guest gets it (no `participant` term). */
		viewer?: boolean;
		server?: Stub[];
		worker?: Stub[];
	} = {},
) {
	const record = (name: string, args: unknown) => {
		calls[name] = [...(calls[name] ?? []), args];
	};
	let mode: Cell<boolean> | undefined;
	const server: Stub[] = [
		[
			Sessions,
			(_input, _principal, self) => ({
				sessions: self.state([SESSION]),
			}),
			["guest"],
		],
		[
			Subagents,
			(_input, _principal, self) => ({
				children: self.state({
					s: options.children ?? [],
				}),
			}),
			["viewer"],
		],
		[
			SessionMetrics,
			(_input, _principal, self) => ({
				clients: self.state(1),
				usage: self.state(null),
			}),
		],
	];
	const worker: Stub[] = [
		[
			Chat,
			(raw, _principal, self) => {
				const input = raw as { conversation: number };
				if (options.viewer)
					return {
						view: self.state(options.views?.(input.conversation) ?? viewOf()),
						model: self.state(META),
						liveShell: self.state(null),
						stats: self.state(null),
						entries: () => ({ items: [], more: false }),
					};
				return {
					view: self.state(options.views?.(input.conversation) ?? viewOf()),
					model: self.state(META),
					liveShell: self.state(null),
					stats: self.state(null),
					entries: () => ({ items: [], more: false }),
					send: (args: unknown) => {
						record("send", { conversation: input.conversation, ...(args as object) });
						return { submissionId: 1 };
					},
					stop: () => ({ restored: [] }),
					dequeue: () => ({ text: null }),
					configure: () => {},
					compact: () => ({ taskId: 1 }),
					abortCompaction: () => ({ aborted: 0 }),
					reset: () => {},
					shell: () => ({ shellId: "shell-1" }),
					abortShell: () => ({ aborted: false }),
					dequeueOwn: () => ({ restored: [], skipped: 0 }),
				};
			},
			() => (options.viewer ? [] : ["participant"]),
		],
		[
			Drafts,
			(_input, _principal, self) => ({
				drafts: self.state([]),
				claim: () => ({ texts: [] }),
			}),
		],
		[
			SubagentControl,
			() => ({
				archive: (args: unknown) => {
					record("archive", args);
				},
			}),
		],
		[
			ChatMode,
			(_input, _principal, self) => {
				const enabledState = self.state(options.chatMode ?? false);
				const waiting = self.state(0);
				const name = self.state("Nycode");
				mode = enabledState;
				return {
					enabled: enabledState,
					waiting,
					name,
					set: ({ enabled }: { enabled: boolean }, ctx: Ctx) => {
						record("setChatMode", enabled);
						enabledState.replace(ctx, enabled);
					},
					rename: ({ name: next }: { name: string }, ctx: Ctx) => {
						record("renameAgent", next);
						name.replace(ctx, next);
					},
				};
			},
			["owner"],
		],
	];
	return {
		server: [...server, ...(options.server ?? [])],
		worker: [...worker, ...(options.worker ?? [])],
		mode: () => mode,
	};
}

export async function setup(
	t: { after(fn: () => unknown): void },
	options: Parameters<typeof fixture>[1] & {
		facets?: ReturnType<typeof defineFacet>[];
		role?: "owner" | "guest";
		calls?: Calls;
	} = {},
) {
	const calls: Calls = options.calls ?? {};
	const { server, worker } = fixture(calls, options);
	const setup = await topology(t, {
		server,
		worker,
		facets: options.facets ?? [tuiCoreFacet, chatTui, sessionsTui, statusTui, subagentsTui, chatModeTui],
		columns: 100,
		...(options.role ? { role: options.role } : {}),
	});
	setup.runtime.navigate("chat", "s");
	await poll(async () => !(await setup.screen()).includes("Connecting conversation"));
	return { ...setup, calls };
}

export const child = (patch: Partial<Child>): Child => ({
	name: "helper",
	conversationId: 2,
	model: "faux/faux-1",
	thinkingLevel: "off",
	tools: ["read"],
	lastEntryId: 1,
	...patch,
});

export const ESC = "\x1b";
export const F2 = "\x1bOQ";
export const PAGE_DOWN = "\x1b[6~";
export const TAB = "\t";
export const CTRL_T = "\x14";
export const CTRL_P = "\x10";
export const CTRL_K = "\x0b";

/** Owner-only server objects (P11d-g): each records calls; `cells` exposes state the test changes later. */
export function ownerStubs(calls: Calls) {
	const record = (name: string, args: unknown) => {
		calls[name] = [...(calls[name] ?? []), args];
	};
	const cells: { notices?: Cell<{ id: number; time: number; source: string; message: string }[]> } = {};
	const hostKey = { state: "unknown" as const, fingerprints: ["SHA256:abc"], lines: ["box ssh-ed25519 AAAA"] };
	const stubs: Stub[] = [
		[
			LogNotices,
			(_input, _principal, self) => {
				record("noticesAcquired", true);
				const notices = self.state([{ id: 1, time: 1, source: "server", message: "old trouble" }]);
				cells.notices = notices;
				return {
					notices,
					dismiss: ({ id }: { id: number }, ctx: Ctx) => {
						record("dismiss", id);
						notices.replace(
							ctx,
							(notices.value ?? []).filter((notice) => notice.id !== id),
						);
					},
				};
			},
		],
		[
			Logs,
			(raw, _principal, self) => {
				const { source } = raw as { source: string };
				record("logs", source);
				return {
					sources: self.state([{ id: "session:s", lines: 1, updatedAt: 1 }]),
					lines: self.state([
						{ id: 1, time: 1, level: "stdout", text: `first line of ${source}` },
						{ id: 2, time: 2, level: "stderr", text: `last line of ${source}` },
					]),
				};
			},
		],
		[
			SessionStatus,
			(_input, _principal, self) => ({
				statuses: self.state({
					s: { running: false, error: "worker exited with code 1", tasks: 0, busy: [] },
				}),
			}),
			["viewer"],
		],
		[
			WorkerControl,
			(raw) => ({
				restart: () => {
					record("retry", (raw as { session: string }).session);
				},
				stop: () => {
					record("stop", (raw as { session: string }).session);
				},
			}),
		],
		[
			Envs,
			(_input, _principal, self) => ({
				envs: self.state([
					{ name: "box", config: { type: "ssh", host: "box.example", user: "me" }, sessions: 2 },
					{
						name: "lab",
						config: { type: "ssh", host: "lab.example" },
						sessions: 0,
						test: { ok: false, testedAt: 1, error: "host key not trusted", hostKey },
					},
				]),
				failure: self.state(null),
				machines: self.state({ kind: "signedOut" }),
				test: ({ name }: { name: string }) => {
					record("test", name);
					return {
						ok: true,
						testedAt: 2,
						platform: "linux",
						arch: "x64",
						home: "/users/me",
						version: "1",
						latencyMs: 12,
						watchMode: "native",
						warnings: [],
					};
				},
				acceptHostKey: (args: unknown) => {
					record("acceptHostKey", args);
				},
				forgetHostKey: (args: unknown) => {
					record("forgetHostKey", args);
				},
				list: () => [],
				warm: () => {
					record("warm", true);
				},
				save: () => {},
				delete: () => {},
				generateKey: () => ({ publicKey: "", identityFile: "" }),
				uploadKey: () => ({ publicKey: "", identityFile: "" }),
				publicKey: () => null,
				listDirectory: () => ({ path: "/", parent: null, directories: [], truncated: false }),
				sandboxStatus: () => ({ state: "stopped" as const }),
				sandboxStart: () => ({ state: "stopped" as const }),
				sandboxStop: () => ({ state: "stopped" as const }),
				sandboxResetDisk: () => ({ state: "stopped" as const }),
			}),
		],
		[
			Ports,
			(_input, _principal, self) => ({
				forwards: self.state([
					{
						id: "f1",
						port: 5173,
						name: "vite",
						url: `https://fwd--${"a".repeat(32)}--x1.radius.example/`,
					},
					{ id: "f2", port: 9000, url: "https://evil.example/phish" },
				]),
				radiusOrigin: self.state("https://radius.example"),
				add: (args: unknown) => {
					record("addPort", args);
				},
				remove: (args: unknown) => {
					record("removePort", args);
				},
				setPublic: (args: unknown) => {
					record("setPublic", args);
				},
			}),
			["owner"],
		],
		[GuestPresence, () => ({})],
		[
			Sharing,
			(_input, _principal, self) => {
				record("sharingAcquired", true);
				const env = self.state("box");
				const links = self.state<{ mode: "view" | "full"; token: string; url: string }[]>([]);
				const guests = self.state([{ id: "g1", name: "Alice", mode: "view" }]);
				const people = self.state([]);
				const peopleUrl = self.state(null);
				let tokens = 0;
				return {
					env,
					links,
					guests,
					people,
					peopleUrl,
					share: (args: unknown) => {
						record("share", args);
					},
					link: (args: { mode: "view" | "full"; reset?: boolean }, ctx: Ctx) => {
						record("link", args);
						const token = `tok-${args.mode}-${++tokens}`;
						links.replace(ctx, [
							...(links.value ?? []).filter((link) => link.mode !== args.mode),
							{ mode: args.mode, token, url: `https://share.test/join/${token}` },
						]);
					},
					remove: (args: unknown) => {
						record("removeGuest", args);
					},
				};
			},
		],
		[
			Devices,
			(_input, _principal, self) => ({
				canMint: self.state(true),
				token: () => {
					record("token", true);
					return { token: "one-time-token-123" };
				},
			}),
		],
	];
	return { stubs, cells };
}

export const OWNER_FACETS = [tuiCoreFacet, chatTui, statusTui, logsTui, envsTui, portsTui, devicesTui, sharingTui];

export const resultEntry = (
	id: number,
	toolCallId: string,
	toolName: string,
	details: JsonValue,
	text: string,
): EntryRecord =>
	entry(id, {
		kind: "nycode.tool-result",
		model: [
			{
				role: "toolResult",
				toolCallId,
				toolName,
				content: [{ type: "text", text }],
				details,
				isError: false,
				timestamp: id,
			},
		],
	});
export const callEntry = (
	id: number,
	toolCallId: string,
	name: string,
	args: { [key: string]: JsonValue },
): EntryRecord =>
	entry(id, {
		kind: "nycode.assistant",
		model: [
			{
				role: "assistant",
				content: [{ type: "toolCall", id: toolCallId, name, arguments: args }],
				api: "openai-completions",
				provider: "faux",
				model: "faux-1",
				stopReason: "toolUse",
				timestamp: id,
				usage: {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
			},
		],
	});

export const FILE_ID = "0b3f2c1e-1111-4222-8333-444455556666";

export function contentStubs(calls: Calls): Stub[] {
	const record = (name: string, args: unknown) => {
		calls[name] = [...(calls[name] ?? []), args];
	};
	return [
		[
			SentFiles,
			() => ({
				preview: ({ id }: { id: string }) => {
					record("preview", id);
					return { name: "report.csv", size: 12, text: "a,b\n1,2", truncated: false };
				},
			}),
		],
	];
}

export type Summary = { id: string; kind: "html" | "md"; title: string; version: number; updated: number };

/** The session's artifacts on the server, with what `read` gives for each (and records it). */
export function artifactStubs(
	calls: Calls,
	summaries: Summary[],
	content: (id: string, version: number) => string,
	onList?: (list: Cell<Summary[]>) => void,
): Stub[] {
	return [
		[
			Artifacts,
			(_input, _principal, self) => {
				const list = self.state(summaries);
				onList?.(list);
				return {
					artifacts: list,
					read: ({ id, version }: { id: string; version: number }) => {
						calls.readArtifact = [...(calls.readArtifact ?? []), { id, version }];
						const summary = list.value.find((each) => each.id === id)!;
						return { summary, version, content: content(id, version) };
					},
				};
			},
			["viewer"],
		],
	];
}
