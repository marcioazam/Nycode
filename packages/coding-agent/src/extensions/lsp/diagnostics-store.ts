import type { Diagnostic } from "vscode-languageserver-protocol";
import { uriToFilePath } from "./_shared/paths.ts";
import type { StoredDiagnostics } from "./_shared/types.ts";

export const DEFAULT_DIAGNOSTICS_QUIET_MS = 150;

export class DiagnosticsStore {
	private readonly diagnostics = new Map<string, StoredDiagnostics>();
	private readonly updateSeq = new Map<string, number>();
	private readonly listeners = new Map<string, Set<() => void>>();
	private readonly activeWaiters = new Set<() => void>();

	private key(serverId: string, root: string, file: string): string {
		return `${serverId}\u0000${root}\u0000${file}`;
	}

	getUpdateSeq(serverId: string, root: string, file: string): number {
		return this.updateSeq.get(this.key(serverId, root, file)) ?? 0;
	}

	hasReceived(serverId: string, root: string, file: string): boolean {
		return this.getUpdateSeq(serverId, root, file) > 0;
	}

	set(serverId: string, root: string, uri: string, diagnostics: Diagnostic[], version?: number): void {
		const file = uriToFilePath(uri);
		const key = this.key(serverId, root, file);
		this.updateSeq.set(key, (this.updateSeq.get(key) ?? 0) + 1);
		if (diagnostics.length === 0) {
			this.diagnostics.delete(key);
		} else {
			this.diagnostics.set(key, {
				serverId,
				root,
				file,
				version,
				diagnostics,
				updatedAt: Date.now(),
			});
		}
		const keyListeners = this.listeners.get(key);
		if (keyListeners) {
			for (const notify of [...keyListeners]) {
				notify();
			}
		}
	}

	get(serverId: string, root: string, file: string): StoredDiagnostics | undefined {
		return this.diagnostics.get(this.key(serverId, root, file));
	}

	getAllForFile(file: string): StoredDiagnostics[] {
		return [...this.diagnostics.values()].filter((entry) => entry.file === file);
	}

	waitForUpdate(
		serverId: string,
		root: string,
		file: string,
		sinceSeq: number,
		maxWaitMs: number,
		signal?: AbortSignal,
		quietMs: number = DEFAULT_DIAGNOSTICS_QUIET_MS,
	): Promise<void> {
		if (signal?.aborted) return Promise.reject(new Error("aborted"));
		if (maxWaitMs <= 0) return Promise.resolve();

		const key = this.key(serverId, root, file);
		const deadline = Date.now() + maxWaitMs;
		const effectiveQuietMs = Math.max(0, Math.min(quietMs, maxWaitMs));

		return new Promise<void>((resolve, reject) => {
			let settled = false;
			let maxTimer: ReturnType<typeof setTimeout> | undefined;
			let quietTimer: ReturnType<typeof setTimeout> | undefined;

			const cleanup = () => {
				if (maxTimer !== undefined) {
					clearTimeout(maxTimer);
					maxTimer = undefined;
				}
				if (quietTimer !== undefined) {
					clearTimeout(quietTimer);
					quietTimer = undefined;
				}
				const set = this.listeners.get(key);
				if (set) {
					set.delete(onUpdate);
					if (set.size === 0) this.listeners.delete(key);
				}
				signal?.removeEventListener("abort", onAbort);
				this.activeWaiters.delete(finish);
			};

			const finish = () => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve();
			};

			const onAbort = () => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(new Error("aborted"));
			};

			const armQuiet = () => {
				if (settled) return;
				if (quietTimer !== undefined) clearTimeout(quietTimer);
				const remaining = deadline - Date.now();
				const wait = Math.min(effectiveQuietMs, remaining);
				if (wait <= 0) {
					finish();
					return;
				}
				quietTimer = setTimeout(finish, wait);
			};

			const onUpdate = () => {
				armQuiet();
			};

			let keyListeners = this.listeners.get(key);
			if (!keyListeners) {
				keyListeners = new Set();
				this.listeners.set(key, keyListeners);
			}
			keyListeners.add(onUpdate);
			this.activeWaiters.add(finish);
			signal?.addEventListener("abort", onAbort, { once: true });
			maxTimer = setTimeout(finish, maxWaitMs);

			if (this.getUpdateSeq(serverId, root, file) > sinceSeq) {
				armQuiet();
			}
		});
	}

	pendingWaiterCount(): number {
		return this.activeWaiters.size;
	}

	dispose(): void {
		for (const finish of [...this.activeWaiters]) {
			finish();
		}
		this.activeWaiters.clear();
		this.listeners.clear();
	}
}
