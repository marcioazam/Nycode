// Backup of the shared npm project (`<installRoot>/package.json`, `package-lock.json`, `node_modules/<name>`) taken
// before an install or update, so a failed or unusable install can put the previous state back. The backup lives next
// to the install root, never inside `node_modules`, where npm would prune it as an extraneous package.

import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const PROJECT_FILES = ["package.json", "package-lock.json"] as const;

export interface NpmBackup {
	/** Put the previous project files and packages back and delete the backup. Throws, keeping the backup, if it cannot. */
	restore(): void;
	/** The install succeeded: delete the backup. */
	discard(): void;
	readonly dir: string;
}

/** Copy the project files and move each live `node_modules/<name>` into a sibling backup directory. */
export function backupNpmProject(
	installRoot: string,
	names: readonly string[],
	rename: (from: string, to: string) => void = renameSync,
): NpmBackup {
	const dir = `${installRoot}.backup.${Date.now()}-${randomUUID().slice(0, 8)}`;
	const liveOf = (name: string): string => join(installRoot, "node_modules", name);
	const savedOf = (name: string): string => join(dir, "node_modules", name);
	const hadPackage = new Set(names.filter((name) => existsSync(liveOf(name))));

	const restore = (): void => {
		for (const name of names) {
			if (existsSync(savedOf(name))) {
				rmSync(liveOf(name), { recursive: true, force: true });
				mkdirSync(dirname(liveOf(name)), { recursive: true });
				rename(savedOf(name), liveOf(name));
			} else if (!hadPackage.has(name)) {
				// Not installed before: whatever npm left is the failed install.
				rmSync(liveOf(name), { recursive: true, force: true });
			}
		}
		for (const file of PROJECT_FILES) {
			const saved = join(dir, file);
			if (existsSync(saved)) copyFileSync(saved, join(installRoot, file));
			else rmSync(join(installRoot, file), { force: true });
		}
		rmSync(dir, { recursive: true, force: true });
	};

	mkdirSync(dir, { recursive: true });
	try {
		for (const file of PROJECT_FILES) {
			if (existsSync(join(installRoot, file))) copyFileSync(join(installRoot, file), join(dir, file));
		}
		for (const name of hadPackage) {
			mkdirSync(dirname(savedOf(name)), { recursive: true });
			rename(liveOf(name), savedOf(name));
		}
	} catch (error) {
		restore();
		throw error;
	}
	return { restore, discard: () => rmSync(dir, { recursive: true, force: true }), dir };
}
