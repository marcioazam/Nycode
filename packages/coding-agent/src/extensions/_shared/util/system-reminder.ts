/**
 * The one builder for `<system-reminder>` blocks. Text inside a reminder often comes from the model or a tool (a todo
 * title, a run's output), so any `<system-reminder>` or `</system-reminder>` tag in it is escaped to `&lt;...`: the
 * content can neither close the block early nor open a forged one (ZCode audit finding 25).
 */

/** An opening or closing reminder tag, any case. */
const NESTED_TAG = /<(\/?system-reminder)\b/gi;

/** `content` wrapped in `<system-reminder>` tags, with nested reminder tags in it escaped. */
export function wrapSystemReminder(content: string): string {
	return `<system-reminder>${content.replace(NESTED_TAG, "&lt;$1")}</system-reminder>`;
}
