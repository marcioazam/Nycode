// experimental.hideDeniedTools: tools a `deny` rule without a specifier removes leave the initial tool set, so the
// system prompt and the tool schema never carry them.
import { isProjectApprovedSilently } from "../../extensions/_shared/project/project-approval.ts";
import { fullyDeniedToolNames } from "../permissions/policy.ts";

/** `names` without the tools that are fully denied for `cwd`; the policy is read once, at session creation. */
export function withoutDeniedTools(names: string[], cwd: string, isProjectTrusted: () => boolean): string[] {
	if (names.length === 0) return names;
	const projectApproved = isProjectApprovedSilently({ cwd, isProjectTrusted });
	const denied = new Set(fullyDeniedToolNames({ cwd, projectApproved }, names));
	return denied.size === 0 ? names : names.filter((name) => !denied.has(name));
}
