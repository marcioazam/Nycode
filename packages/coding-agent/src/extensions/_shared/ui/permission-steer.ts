// The note a user typed while declining the last permission card: written by folha's confirm card,
// read once by the core permission gate (core may not import folha directly).

let lastPermissionSteerNote: string | undefined;

/** Store (or clear, with `undefined`) the steering note of the confirmation card on screen. */
export function setLastPermissionSteerNote(note: string | undefined): void {
	lastPermissionSteerNote = note;
}

/** Read and clear any inline user steering note entered while declining the last confirmation card. */
export function consumeLastPermissionSteerNote(): string | undefined {
	const note = lastPermissionSteerNote;
	lastPermissionSteerNote = undefined;
	return note;
}
