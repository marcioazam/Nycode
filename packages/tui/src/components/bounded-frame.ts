export interface ContentRowMapping {
	readonly contentIndex: number;
	readonly frameIndex: number;
}

export interface BoundedFrameResult {
	readonly lines: readonly string[];
	readonly contentRows: readonly ContentRowMapping[];
}

export interface BoundedFrameOptions {
	readonly scrollOffset?: number;
}

/**
 * Composes header, vertically clipped content, and footer within `maxHeight` rows while
 * returning an exact `contentRows` table mapping rendered frame rows back to content indices.
 */
export function renderBoundedFrame(
	contentLines: readonly string[],
	header: readonly string[],
	footer: readonly string[],
	maxHeight: number,
	options: BoundedFrameOptions = {},
): BoundedFrameResult {
	const limit = Math.max(0, Math.floor(maxHeight));
	if (limit === 0) {
		return { lines: [], contentRows: [] };
	}

	const visibleHeader = header.slice(0, limit);
	const remainingAfterHeader = limit - visibleHeader.length;
	const visibleFooter = footer.slice(0, remainingAfterHeader);
	const availableContentHeight = Math.max(0, remainingAfterHeader - visibleFooter.length);

	const maxOffset = Math.max(0, contentLines.length - availableContentHeight);
	const rawOffset = options.scrollOffset ?? 0;
	const clampedOffset = Math.max(0, Math.min(Math.floor(rawOffset), maxOffset));

	const visibleContent =
		availableContentHeight > 0 ? contentLines.slice(clampedOffset, clampedOffset + availableContentHeight) : [];

	const lines: string[] = [...visibleHeader];
	const contentRows: ContentRowMapping[] = [];

	for (let i = 0; i < visibleContent.length; i++) {
		contentRows.push({
			contentIndex: clampedOffset + i,
			frameIndex: lines.length,
		});
		lines.push(visibleContent[i]);
	}

	for (const line of visibleFooter) {
		lines.push(line);
	}

	return { lines, contentRows };
}

/**
 * Translates a frame-local row coordinate `y` into the underlying content line index,
 * or `undefined` when `y` falls on header, footer, or outside the frame.
 */
export function mapFrameRowToContent(contentRows: readonly ContentRowMapping[], y: number): number | undefined {
	if (contentRows.length === 0) return undefined;
	const firstFrameRow = contentRows[0].frameIndex;
	const offset = y - firstFrameRow;
	if (offset < 0 || offset >= contentRows.length) return undefined;
	const entry = contentRows[offset];
	if (entry.frameIndex === y) return entry.contentIndex;
	for (const row of contentRows) {
		if (row.frameIndex === y) return row.contentIndex;
	}
	return undefined;
}
