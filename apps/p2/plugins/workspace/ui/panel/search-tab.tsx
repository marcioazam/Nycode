import { SearchIcon, type WorkspaceFileRoute, type WorkspaceRoute } from "@p2/app/v1/web";
import type { WorkspaceResult } from "../../env/protocol.ts";
import type { Loaded } from "./util.tsx";

type SearchResult = Extract<WorkspaceResult, { kind: "search" }>;

/** The Search tab: the search form with its file filters and the submitted search's matches. */
export function SearchTab({
	search,
	searchKey,
	submitted,
	searchText,
	setSearchText,
	include,
	setInclude,
	exclude,
	setExclude,
	filters,
	setFilters,
	setSubmitted,
	split,
	selection,
	setSelection,
}: {
	search: Loaded<SearchResult>;
	searchKey: string;
	submitted: WorkspaceRoute["search"];
	searchText: string;
	setSearchText: (value: string) => void;
	include: string;
	setInclude: (value: string) => void;
	exclude: string;
	setExclude: (value: string) => void;
	filters: boolean;
	setFilters: (value: boolean) => void;
	setSubmitted: (search: WorkspaceRoute["search"]) => void;
	split: boolean;
	selection: WorkspaceFileRoute | undefined;
	setSelection: (next: WorkspaceFileRoute | undefined) => void;
}) {
	const value = search.value;
	const filtered = Boolean(include.trim() || exclude.trim());
	const glob = (label: string, text: string, set: (value: string) => void, example: string) => (
		<label className="search workspace-search workspace-glob">
			<span>{label}</span>
			<input
				value={text}
				maxLength={500}
				autoCapitalize="off"
				autoCorrect="off"
				spellCheck={false}
				onChange={(event) => set(event.target.value)}
				placeholder={example}
				aria-label={`Files to ${label}`}
			/>
		</label>
	);
	return (
		<>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (searchText.trim()) setSubmitted({ text: searchText, include, exclude });
				}}
			>
				<div className="search workspace-search">
					<SearchIcon />
					<input
						type="search"
						value={searchText}
						maxLength={200}
						onChange={(event) => setSearchText(event.target.value)}
						placeholder="Search text in files"
						aria-label="Search text in files"
					/>
					<button
						type="button"
						className="text-action"
						aria-expanded={filters}
						onClick={() => setFilters(!filters)}
					>
						{filters || !filtered ? "Filters" : "Filters on"}
					</button>
				</div>
				{filters && (
					<>
						{glob("include", include, setInclude, "*.ts, src/")}
						{glob("exclude", exclude, setExclude, "*.test.ts, dist")}
					</>
				)}
				{/* Enter in any field submits the form. */}
				<button type="submit" hidden />
			</form>
			{search.error ? (
				<p className="notice error workspace-note">{search.error}</p>
			) : !submitted ? (
				<p className="notice workspace-note">
					Literal text; case-insensitive unless it has capitals. Ignored files are skipped.
					{filters &&
						" Filters take comma-separated globs such as *.ts, *.{ts,tsx} or src/, matching at any depth unless they start with ./."}
				</p>
			) : !value || search.key !== searchKey ? (
				<div className="spinner large" />
			) : (
				<div className="workspace-list">
					{value.matches.map((match, index) => (
						<button
							type="button"
							key={`${match.path}:${match.line}:${index}`}
							className="workspace-row match"
							aria-current={
								split && selection?.path === match.path && selection.line === match.line ? "true" : undefined
							}
							onClick={() => setSelection({ path: match.path, view: "file", line: match.line })}
						>
							<span className="workspace-name">
								<span className="muted">
									{match.path}:{match.line}
								</span>
								<br />
								{match.text.trim()}
							</span>
						</button>
					))}
					{!value.matches.length && <p className="notice workspace-note">No matches.</p>}
					{value.truncated && <p className="notice workspace-note">Showing the first matches.</p>}
				</div>
			)}
		</>
	);
}
