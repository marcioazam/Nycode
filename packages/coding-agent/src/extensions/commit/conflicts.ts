// Conflict regions of a file with merge markers, so the model reads only the conflicting lines
// instead of a whole large file (audit finding 22).

/** One `<<<<<<<` … `>>>>>>>` block, 1-based inclusive lines, with its sides. */
export interface ConflictRegion {
	startLine: number;
	endLine: number;
	ours: string[];
	base: string[] | undefined;
	theirs: string[];
}

/** Every complete conflict block of `text`; an unterminated block is ignored. */
export function findConflicts(text: string): ConflictRegion[] {
	const lines = text.split("\n");
	const regions: ConflictRegion[] = [];
	let current: { start: number; ours: string[]; base?: string[]; theirs?: string[] } | undefined;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (line === undefined) continue;
		if (line.startsWith("<<<<<<<")) current = { start: i + 1, ours: [] };
		else if (!current) continue;
		else if (line.startsWith("|||||||") && !current.theirs) current.base = [];
		else if (line.startsWith("=======") && !current.theirs) current.theirs = [];
		else if (line.startsWith(">>>>>>>") && current.theirs) {
			regions.push({
				startLine: current.start,
				endLine: i + 1,
				ours: current.ours,
				base: current.base,
				theirs: current.theirs,
			});
			current = undefined;
		} else (current.theirs ?? current.base ?? current.ours).push(line);
	}
	return regions;
}

/** Compact listing of a file's conflicts, each side indented, for the model. */
export function formatConflicts(path: string, regions: ConflictRegion[]): string {
	if (regions.length === 0) return `${path}: no conflict markers`;
	const blocks = regions.map((region, index) => {
		const side = (label: string, body: string[]) => [`  ${label}:`, ...body.map((line) => `    ${line}`)];
		return [
			`#${index + 1} lines ${region.startLine}-${region.endLine}`,
			...side("ours", region.ours),
			...(region.base ? side("base", region.base) : []),
			...side("theirs", region.theirs),
		].join("\n");
	});
	return `${path}: ${regions.length} conflict(s)\n${blocks.join("\n")}`;
}
