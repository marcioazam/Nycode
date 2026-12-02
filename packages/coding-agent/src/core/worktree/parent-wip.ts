// A commit of the parent's working tree, so an isolated child starts from the parent's uncommitted work. Built in a
// temporary index: the parent's index, tree and refs are never touched (the commit is a loose object, collected by gc).

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { isSensitivePath } from "../permissions/guard/rules/edit.ts";
import { git, localFilterOverrides, runGit } from "./git.ts";

/** Untracked paths added per `git add`, to keep the argument list bounded. */
const ADD_CHUNK = 200;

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
		// No index file (never written): the adds below build the temporary one from scratch.
		if (fs.existsSync(parentIndex)) fs.copyFileSync(parentIndex, tempIndex);
		const env = { GIT_INDEX_FILE: tempIndex, GIT_LITERAL_PATHSPECS: "1" };
		await runGit(repoRoot, ["add", "-u"], { extraConfig: overrides, env });
		// Untracked secrets (keys, credentials) stay out of the child's branch; tracked ones were already committed.
		const untracked = (await runGit(repoRoot, ["ls-files", "-o", "--exclude-standard", "-z"])).stdout
			.split("\0")
			.filter((file) => file !== "" && !isSensitivePath(path.join(repoRoot, file), repoRoot));
		for (let i = 0; i < untracked.length; i += ADD_CHUNK) {
			await runGit(repoRoot, ["add", "--", ...untracked.slice(i, i + ADD_CHUNK)], { extraConfig: overrides, env });
		}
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
