// The base page's own texts (everything that reaches the page is a message): what the page signed out says, and what
// it says in a browser too old for it. Neither has a host, so no reader's language: they read the first catalog,
// English.

import { defineMessages } from "@earendil-works/p4/v1";

/** The page's messages, by key. */
export const messages = defineMessages("p4.page", {
	en: {
		signedOut: "Signed out",
		signInHere: "Open a sign-in link to use Nycode here.",
		ownerLink: "On the computer Nycode runs on, the p4 command prints the owner's sign-in link.",
		tooOld: "This browser is too old for Nycode",
		updateBrowser: "Open Nycode in a current Chrome, Safari or Firefox, or update this browser.",
	},
});
