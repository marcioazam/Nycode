// The boot smoke's plugin (`test/base/boot.test.ts`), in a launched Nycode's user root: the command `boot.notebook` makes a
// notebook in Nycode by server code, as a plugin does (`makeThing`), and answers its id and Nycode's. Nycode's id is not offered to
// a plugin's server code before the roots' reader (`rootsOf`, ERNDL-1248), so the test reads it from the launched
// store and leaves it in the data directory's `boot-nycode`.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { contribute, defineFacet, NotesKind } from "@earendil-works/p4/v1";
import { makeThing, ServerCommands, ServerRuntime, Things } from "@earendil-works/p4/v1/server";

export default defineFacet((host) => {
	contribute(host, "boot.notebook", (self) => {
		const runtime = self.registry(ServerRuntime);
		const things = self.get(Things, {});
		self.contribute(ServerCommands, {
			name: "boot.notebook",
			run: async (ctx) => {
				const nycode = (await readFile(join(runtime.value.dataDir, "boot-nycode"), "utf8")).trim();
				const { thing } = await makeThing(
					things,
					NotesKind,
					{ workspace: nycode, name: "Boot", input: {}, by: { kind: "plugin", plugin: "p4-test-boot" } },
					ctx,
				);
				return { nycode, notebook: thing };
			},
		});
	});
});
