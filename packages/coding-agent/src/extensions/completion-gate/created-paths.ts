/**
 * The absolute paths that a run named and that did not exist before it (H-N18, ADR-0061), for the verification reminder. A
 * model cannot tell its leftovers from what was there: it took a file that it had overwritten for one of its own and
 * deleted it. Nycode looks at each path once, before the first command that names it, so a file that was there never enters
 * the list. Two that do: one that another program makes after the run named its path, and one that the run itself removed
 * (`make clean`) and made again before it named it. The text asks to delete only what the run's own checks needed.
 */
import { lstatSync } from "node:fs";

/** `/tmp/frame.bmp` in a request or a command; not the path of a URL nor a part of a relative path. */
const ABSOLUTE_PATH = /(?<![\w.$~*/:-])\/(?:[\w.+@-]+\/)*[\w.+@-]*[\w+@-]/g;
const MAX_LISTED = 12;

export interface PathLog {
	/** Looks at the paths of `text` that were not named yet; call it before the text is acted on. */
	see(text: string): void;
	/** The paths that were not there when first named and are there now; a directory (`/`) stands for all that is in it. */
	created(): string[];
}

/** `look` throws ENOENT for a missing path; it must not follow a link, which is there also without its target. */
export function createPathLog(look: (path: string) => unknown = lstatSync): PathLog {
	const before = new Map<string, boolean>();
	// one that cannot be looked at may hold a file of the user: it counts as there
	const exists = (path: string): boolean => {
		try {
			look(path);
			return true;
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			return code !== "ENOENT" && code !== "ENOTDIR";
		}
	};
	return {
		see(text) {
			for (const path of text.match(ABSOLUTE_PATH) ?? []) if (!before.has(path)) before.set(path, exists(path));
		},
		created() {
			const made = [...before]
				.filter(([path, existed]) => !existed && exists(path))
				.map(([path]) => path)
				.sort();
			const top = made.filter((path) => !made.some((parent) => path.startsWith(`${parent}/`)));
			const listed = top
				.slice(0, MAX_LISTED)
				.map((path) => (lstatSync(path, { throwIfNoEntry: false })?.isDirectory() ? `${path}/` : path));
			return top.length > MAX_LISTED ? [...listed, `and ${top.length - MAX_LISTED} more`] : listed;
		},
	};
}
