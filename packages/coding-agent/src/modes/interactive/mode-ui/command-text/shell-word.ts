/** A POSIX shell word for `value`: unchanged when it holds only safe characters, else single-quoted. */
export function quoteIfNeeded(value: string): string {
	// A leading tilde is never safe: the shell expands `~` and `~user` at the start of a word.
	if (value.length > 0 && !value.startsWith("~") && !/[^a-zA-Z0-9_\-./~:@]/.test(value)) {
		return value;
	}
	return `'${value.replace(/'/g, `'\\''`)}'`;
}
