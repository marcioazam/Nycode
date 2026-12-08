// A sign-in link's page (`link-page.ts`): the values its script embeds are JavaScript literals that cannot end the
// script element, and read back as the same strings.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkPage } from "../../providers/link-page.ts";

describe("a sign-in link's page", () => {
	it("embeds its path as a literal that cannot end the script element", () => {
		const path = "/x</script><img src=y>\u2028";
		const page = linkPage(path, "n");
		assert.equal(page.match(/<\/script>/g)?.length, 1);
		const literal = /fetch\(("[^"]*")/.exec(page)?.[1];
		assert.equal(literal, '"/x\\u003c/script\\u003e\\u003cimg src=y\\u003e\\u2028"');
		assert.equal(JSON.parse(literal ?? ""), path);
	});
});
