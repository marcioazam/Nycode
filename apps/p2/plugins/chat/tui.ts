// The chat screen: coding-agent's fullscreen chat layout (chat-viewport.ts, DurableTui) over a p2 conversation.
// The transcript is incremental components in a ScrollView (nycode-tui's scroll and search keys), the dock holds the
// pending area and Nycode's editor with the working indicator in its border. Everything the reader leaves behind is kept
// per viewed conversation, (session, conversation): references, drafts, pending send IDs and the reading position (P0c).
// The surface's wiring is tui/core.ts, its operations tui/surface.ts, its commands tui/commands.ts.

import { serveKeyed } from "@p2/app/v1";
import { tuiFacet } from "@p2/app/v1/tui";
import { TranscriptEntries } from "./contract.ts";
import { CHAT_COMMANDS } from "./tui/commands.ts";
import { ChatSurface } from "./tui/surface.ts";

// The chat plugin defines the transcript's entry displays (chat-mode adds its own): served on the TUI too.
export default tuiFacet(
	"chat",
	(runtime) => new ChatSurface(runtime),
	CHAT_COMMANDS,
	(host) => serveKeyed(host, TranscriptEntries),
);
