// The mutation check (testing.md rule 9; `test/mutate.ts`) for the harness core's rules (ERNDL-1265's design, §1-§10)
// and code mode's (ERNDL-1252).
// Run by hand (through `heavy.sh test`), not by `npm test`:
//   node --conditions=source --disable-warning=ExperimentalWarning plugins/harness/test/mutations.ts

import { mutate } from "../../../test/mutate.ts";
import { MUTATIONS as PARTS } from "./parts/mutations.ts";
import { MUTATIONS as RUNTIME } from "./runtime/mutations.ts";

await mutate([...PARTS, ...RUNTIME]);
