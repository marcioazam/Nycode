import { VERSION } from "../../config.ts";

/** The honest ACP client identity (clientInfo.name) and the version it reports. */
export const PACKAGE_NAME = "nycode-antigravity-acp";
export const PACKAGE_VERSION = VERSION;
/** Kept equal to the pin in packages/coding-agent/package.json (test/antigravity-acp/constants.test.ts). */
export const ACP_SDK_VERSION = "2.12.1";
export const ACP_PROTOCOL_VERSION = 1;
export const MANAGED_AUTH_MARKER = "pi-antigravity-acp:managed-by-antigravity";
export const PERMISSION_TOOL_NAME = "antigravity_acp_permission";
export const PERMISSION_RESULT_KIND = "pi-antigravity-acp-permission-v1";
export const QUOTA_REQUEST_CHANNEL = "antigravity-acp:quota:request";
export const DEFAULT_MAX_BINDINGS = 4;
export const DEFAULT_BINDING_IDLE_MS = 5 * 60_000;
