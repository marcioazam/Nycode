// Validation of the caller's `timeoutMs`, shared by the adapters that bound a request.

/** `undefined` stays unset, 0 means no deadline, a fractional value is floored; a negative or non-finite one throws. */
export function normalizeTimeoutMs(value: number | undefined): number | undefined {
	if (value === undefined) return undefined;
	if (!Number.isFinite(value) || value < 0) {
		throw new Error(`Invalid timeoutMs: ${String(value)}`);
	}
	return Math.floor(value);
}
