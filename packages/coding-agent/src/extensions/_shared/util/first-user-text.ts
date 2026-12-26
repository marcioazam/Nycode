/** The request that opened a session. */
import type { ExtensionContext } from "../../../core/extensions/types.ts";
import { contentText } from "./values.ts";

/** What `--exclude-dynamic-system-prompt-sections` puts before the first request; it is Nycode's text, not the user's. */
const DYNAMIC_SECTIONS = /^<system-reminder>[\s\S]*?<\/system-reminder>\n\n/;

/** Text of the first user message in the branch, or empty when there is none yet or the run carried no user text
 * (for example a slash-command-only turn). */
export function firstUserText(ctx: Pick<ExtensionContext, "sessionManager">): string {
	for (const entry of ctx.sessionManager.getBranch()) {
		if (entry?.type === "message" && entry.message.role === "user") {
			return contentText(entry.message.content, " ").replace(DYNAMIC_SECTIONS, "").trim();
		}
	}
	return "";
}
