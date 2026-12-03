// Entry point for the built-in accounts extension. Spec: docs/specs/0012-accounts.md
import { builtinProviders } from "@nycode/ai/providers/all";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { accounts } from "./commands.ts";
import { accountsConfigPath } from "./config.ts";

export default function accountsExtension(nycode: ExtensionAPI): void {
	accounts(nycode, builtinProviders(), accountsConfigPath());
}
