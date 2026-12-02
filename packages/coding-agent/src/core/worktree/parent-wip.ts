// A commit of the parent's working tree, so an isolated child starts from the parent's uncommitted work. Built in a
// temporary index: the parent's index, tree and refs are never touched (the commit is a loose object, collected by gc).

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { git, localFilterOverrides, runGit } from "./git.ts";

/** The SHA of a commit holding the parent's working tree (child of HEAD), or undefined when the checkout is clean. */
export async function snapshotParentWorkingTree(repoRoot: string): Promise<string | undefined> {
	const overrides = await localFilterOverrides(repoRoot);
	const status = await runGit(repoRoot, ["status", "--porcelain"], {
		readOnly: true,
		extraConfig: overrides,
		maxBuffer: 64 * 1024,
		allowTruncated: true,
	});
	if (!status.truncated && status.stdout.trim() === "") return undefined;

	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-wip-index-"));
	const tempIndex = path.join(tempDir, "index");
	try {
		const parentIndex = await git(repoRoot, "rev-parse", "--path-format=absolute", "--git-path", "index");
		// No index file (never written): `add -A` below builds the temporary one from scratch.
		if (fs.existsSync(parentIndex)) fs.copyFileSync(parentIndex, tempIndex);
		const env = { GIT_INDEX_FILE: tempIndex };
		await runGit(repoRoot, ["add", "-A"], { extraConfig: overrides, env });
		const tree = (await runGit(repoRoot, ["write-tree"], { env })).stdout.trim();
		const identity = ["-c", "user.name=nycode", "-c", "user.email=nycode@localhost", "-c", "commit.gpgsign=false"];
		const commit = await runGit(repoRoot, ["commit-tree", tree, "-p", "HEAD", "-m", "nycode: parent working tree"], {
			extraConfig: identity,
		});
		return commit.stdout.trim();
	} finally {
		fs.rmSync(tempDir, { recursive: true, force: true });
	}
}
