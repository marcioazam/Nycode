/**
 * Net-added unconditional test-disable markers (`it.skip(`, `xdescribe(`, `@pytest.mark.skip`, `#[ignore]`, ...) in
 * `edit`/`write` calls to test files. A skip that turns a red check green looks like a pass to the completion gate,
 * so the gate blocks once and asks for the test back or an explicit reason. Conditional forms (`skipIf`, `runIf`,
 * `@pytest.mark.skipif`, `@unittest.skipIf/Unless`) and comment lines do not count; a marker the same call removes
 * cancels one it adds. A `write` has no old text here, so every marker in its content counts as added.
 */

/** One `edit` or `write` tool call that did not fail. Arguments are model output, so every field is checked. */
export interface TestEditCall {
	name: "edit" | "write";
	path: string;
	args: Record<string, unknown>;
}

const TEST_FILE_RE = /(?:^|\/)(?:test_[^/]+\.py|[^/]+_test\.[^/]+|[^/]+\.(?:test|spec)\.[^/]+|tests?\/.+\.[^/]+)$/i;
const TEST_SKIP_EXCLUDE_PATH_RE = /(?:^|\/)(?:__snapshots__|fixtures?|testdata)\/|\.snap$/i;
const COMMENT_LINE_RE = /^\s*(?:\/\/|#(?!\[)|\/\*|\*)/;
const CONDITIONAL_SKIP_RE = /\.(?:skipIf|runIf)\s*\(|@pytest\.mark\.skipif\b/i;
const UNCONDITIONAL_SKIP_MARKERS: ReadonlyArray<{ label: string; re: RegExp }> = [
	{ label: ".skip(", re: /\b(?:it|test|describe|suite|context|specify)\.skip\s*\(/g },
	{ label: ".only(", re: /\b(?:it|test|describe|suite|context|specify)\.only\s*\(/g },
	{ label: "xit/xtest/xdescribe", re: /\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(/g },
	{ label: "@pytest.mark.skip/xfail", re: /@pytest\.mark\.(?:skip|xfail)\b(?!\s*\([^)]*condition)/g },
	{ label: "pytest.skip(", re: /\bpytest\.skip\s*\(/g },
	{ label: "@unittest.skip", re: /@unittest\.skip\b(?!If|Unless)/g },
	{ label: "t.Skip(", re: /\bt\.Skip(?:f|Now)?\s*\(/g },
	{ label: "#[ignore]", re: /#\[ignore\b/g },
	{ label: "@Disabled/@Ignore", re: /@(?:Disabled|Ignore)\b/g },
];

export function isTestFilePath(filePath: string): boolean {
	const normalized = filePath.replace(/\\/g, "/");
	return TEST_FILE_RE.test(normalized) && !TEST_SKIP_EXCLUDE_PATH_RE.test(normalized);
}

function countMarkers(text: string): Map<string, number> {
	const counts = new Map<string, number>();
	for (const line of text.split(/\r?\n/)) {
		if (COMMENT_LINE_RE.test(line) || CONDITIONAL_SKIP_RE.test(line)) continue;
		for (const { label, re } of UNCONDITIONAL_SKIP_MARKERS) {
			const count = line.match(re)?.length ?? 0;
			if (count > 0) counts.set(label, (counts.get(label) ?? 0) + count);
		}
	}
	return counts;
}

const str = (value: unknown): string => (typeof value === "string" ? value : "");

function addDelta(acc: Map<string, number>, oldText: string, newText: string): void {
	const oldCounts = countMarkers(oldText);
	for (const [label, n] of countMarkers(newText)) acc.set(label, (acc.get(label) ?? 0) + n);
	for (const [label, n] of oldCounts) acc.set(label, (acc.get(label) ?? 0) - n);
}

/** Files whose calls net-added at least one unconditional skip marker, with the marker labels. */
export function detectAddedTestSkips(calls: readonly TestEditCall[]): Array<{ file: string; markers: string[] }> {
	const perFile = new Map<string, Map<string, number>>();
	for (const call of calls) {
		if (!isTestFilePath(call.path)) continue;
		const acc = perFile.get(call.path) ?? new Map<string, number>();
		if (call.name === "write") {
			addDelta(acc, "", str(call.args.content));
		} else if (Array.isArray(call.args.edits)) {
			for (const edit of call.args.edits) {
				if (typeof edit !== "object" || edit === null) continue;
				const rec = edit as Record<string, unknown>;
				addDelta(acc, str(rec.oldText ?? rec.old_string), str(rec.newText ?? rec.new_string));
			}
		} else {
			addDelta(acc, str(call.args.oldText ?? call.args.old_string), str(call.args.newText ?? call.args.new_string));
		}
		perFile.set(call.path, acc);
	}
	const findings: Array<{ file: string; markers: string[] }> = [];
	for (const [file, counts] of perFile) {
		const markers = [...counts].filter(([, delta]) => delta > 0).map(([label]) => label);
		if (markers.length > 0) findings.push({ file, markers });
	}
	return findings;
}
