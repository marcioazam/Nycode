// Uploads the launcher made (P9), shared by the chat surface (its composer chips) and its commands. Never a local path.

/** An upload the launcher made (P9): the server's upload ID and what the chip shows. Never a local path. */
export type LauncherUpload = { id: string; name: string; size: number; mimeType?: string };

export function parseUpload(value: unknown): LauncherUpload | undefined {
	if (!value || typeof value !== "object") return undefined;
	const { id, name, size, mimeType } = value as Record<string, unknown>;
	if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || typeof name !== "string" || typeof size !== "number")
		return undefined;
	return {
		id,
		name: name.slice(0, 255),
		size,
		...(typeof mimeType === "string" ? { mimeType: mimeType.slice(0, 100) } : {}),
	};
}

export const formatSize = (bytes: number): string =>
	bytes < 1024
		? `${bytes} B`
		: bytes < 1048576
			? `${Math.round(bytes / 1024)} KB`
			: `${(bytes / 1048576).toFixed(1)} MB`;
