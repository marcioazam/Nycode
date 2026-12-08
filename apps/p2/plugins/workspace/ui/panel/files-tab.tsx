import { ChevronIcon, FileIcon, SearchIcon, type WorkspaceFileRoute } from "@p2/app/v1/web";
import type { ReactNode } from "react";
import type { WorkspaceResult } from "../../env/protocol.ts";
import type { rankFiles } from "../fuzzy.ts";
import { Highlight, initialView, type Loaded, size } from "./util.tsx";

/** The Files tab: the folder tree, or the name filter's results while one is typed. */
export function FilesTab({
	listings,
	expanded,
	toggleFolder,
	selection,
	split,
	setSelection,
	fileFilter,
	setFileFilter,
	filterText,
	ranked,
	fileIndex,
	filePaths,
	upload,
	uploading,
	uploadError,
	directory,
	rootName,
}: {
	listings: Record<string, Loaded<Extract<WorkspaceResult, { kind: "list" }>>>;
	expanded: ReadonlySet<string>;
	toggleFolder: (path: string) => void;
	selection: WorkspaceFileRoute | undefined;
	split: boolean;
	setSelection: (next: WorkspaceFileRoute | undefined) => void;
	fileFilter: string;
	setFileFilter: (value: string) => void;
	filterText: string;
	ranked: ReturnType<typeof rankFiles>;
	fileIndex: Loaded<Extract<WorkspaceResult, { kind: "files" }>>;
	filePaths: string[] | undefined;
	upload: (picked: File[]) => Promise<void>;
	uploading: string | undefined;
	uploadError: string | undefined;
	directory: string;
	rootName: string;
}) {
	const indent = (depth: number) => ({ paddingLeft: `calc(var(--x) + ${depth * 14}px)` });
	const tree = (folder: string, depth: number): ReactNode[] => {
		const loaded = listings[folder];
		if (!loaded?.value)
			return [
				loaded?.error ? (
					<p key={`${folder}\0error`} className="notice error workspace-note" style={indent(depth)}>
						{loaded.error}
					</p>
				) : (
					<div key={`${folder}\0loading`} className="workspace-row" style={indent(depth)}>
						<span className="spinner" />
					</div>
				),
			];
		// Ignored entries show too, dimmed.
		const entries = loaded.value.entries;
		return [
			...entries.flatMap((entry) => {
				const path = folder ? `${folder}/${entry.name}` : entry.name;
				const className = `workspace-row ${entry.ignored ? "ignored" : ""}`;
				if (entry.kind === "directory") {
					const open = expanded.has(path);
					return [
						<button
							type="button"
							key={path}
							className={`${className} directory`}
							style={indent(depth)}
							aria-expanded={open}
							onClick={() => toggleFolder(path)}
						>
							<span className={`chev ${open ? "open" : ""}`}>
								<ChevronIcon size={12} />
							</span>
							<span className="workspace-name">{entry.name}</span>
						</button>,
						...(open ? tree(path, depth + 1) : []),
					];
				}
				return [
					<button
						type="button"
						key={path}
						className={className}
						style={indent(depth)}
						aria-current={split && selection?.path === path ? "true" : undefined}
						onClick={() => setSelection({ path, view: initialView(path) })}
					>
						<FileIcon />
						<span className="workspace-name">{entry.name}</span>
						<small>{entry.kind === "symlink" ? "link" : size(entry.size)}</small>
					</button>,
				];
			}),
			...(!entries.length
				? [
						<p key={`${folder}\0empty`} className="notice workspace-note" style={indent(depth)}>
							{folder ? "Empty folder." : "Empty directory."}
						</p>,
					]
				: []),
			...(loaded.value.truncated
				? [
						<p key={`${folder}\0truncated`} className="notice workspace-note" style={indent(depth)}>
							Showing the first 2,000 entries.
						</p>,
					]
				: []),
		];
	};
	return (
		<>
			<div className="workspace-filter">
				<div className="search workspace-search">
					<SearchIcon />
					<input
						type="search"
						value={fileFilter}
						maxLength={200}
						autoCapitalize="off"
						autoCorrect="off"
						spellCheck={false}
						onChange={(event) => setFileFilter(event.target.value)}
						onKeyDown={(event) => {
							// As in Quick Open: Enter opens the best match, Escape clears.
							const best = ranked[0];
							if (event.key === "Enter" && best) setSelection({ path: best.path, view: initialView(best.path) });
							else if (event.key === "Escape" && fileFilter) {
								event.stopPropagation();
								setFileFilter("");
							}
						}}
						placeholder="Go to file"
						aria-label="Go to file by name"
					/>
					{fileFilter && (
						<button type="button" className="text-action" onClick={() => setFileFilter("")}>
							Clear
						</button>
					)}
				</div>
				<label
					className="text-action workspace-upload"
					title={`Upload into ${directory ? `${rootName}/${directory}` : rootName}`}
				>
					{uploading ? `Uploading ${uploading}…` : `Upload to ${directory.split("/").pop() || rootName}`}
					<input
						type="file"
						multiple
						hidden
						disabled={uploading !== undefined}
						onChange={(event) => {
							void upload([...(event.target.files ?? [])]);
							event.target.value = "";
						}}
					/>
				</label>
			</div>
			{uploadError && <p className="notice error workspace-note">{uploadError}</p>}
			{filterText ? (
				fileIndex.error ? (
					<p className="notice error workspace-note">{fileIndex.error}</p>
				) : !filePaths ? (
					<div className="spinner large" />
				) : (
					<div className="workspace-list">
						{ranked.map(({ path, score }) => {
							const slash = path.lastIndexOf("/");
							return (
								<button
									type="button"
									key={path}
									className="workspace-row"
									aria-current={split && selection?.path === path ? "true" : undefined}
									onClick={() => setSelection({ path, view: initialView(path) })}
								>
									<FileIcon />
									<span className="workspace-name">
										<Highlight text={path.slice(slash + 1)} matches={score.labelMatch} />
										{slash > 0 && (
											<span className="muted">
												{" "}
												<Highlight text={path.slice(0, slash)} matches={score.descriptionMatch} />
											</span>
										)}
									</span>
								</button>
							);
						})}
						{!ranked.length && <p className="notice workspace-note">No matching files.</p>}
						{fileIndex.value?.truncated && (
							<p className="notice workspace-note">Only the first 50,000 files are searched.</p>
						)}
					</div>
				)
			) : (
				<div className="workspace-list workspace-tree">{tree("", 0)}</div>
			)}
		</>
	);
}
