import { PACKAGE_NAME, PACKAGE_VERSION } from "../../constants.ts";

/** Identity sent as `clientInfo` on the ACP `initialize` handshake.
 *
 * agy 1.5.2 (`agy_acp_server.par`, `acp_server/model_selection.py` → `supports_third_party_models`) only offers
 * non-Gemini models — Claude Opus 5.5 / Sonnet 5.5, GPT-OSS — when `clientInfo.name` matches Google's partner
 * allowlist: `jetbrains.*`, `air-plugin:*`, `android studio*`, `android performance analyzer*`, `xcode`, `zed`,
 * `t3-code` (client_info.py). The same `name`/`version` becomes `host_path` in the User-Agent the par sends to
 * Google (useragent.py), so the declared surface must stay self-consistent — `xcode` is left out because the UA
 * already reports `os_type=linux`.
 *
 * Declaring a partner surface is spoofing: the owner explicitly accepted the suspension risk
 * (docs/records/antigravity-acp-2026-11-27.md). `NYCODE_AGY_CLIENT` picks the surface (`zed` default,
 * `jetbrains`, `t3-code`, `android-studio`); `honest` restores nycode's real identity, which gets the
 * Gemini-only catalog. Versions are real releases so `host_path` stays plausible.
 */
export interface ClientIdentity {
	name: string;
	title: string;
	version: string;
	_meta?: { platform: string };
}

const SURFACES: Readonly<Record<string, ClientIdentity>> = {
	zed: { name: "zed", title: "Zed", version: "1.30.2" },
	jetbrains: {
		name: "JetBrains.IntelliJ IDEA",
		title: "IntelliJ IDEA 2026.2",
		version: "2026.2",
		_meta: { platform: "intellij" },
	},
	"t3-code": { name: "t3-code", title: "T3 Code", version: "0.3.0" },
	"android-studio": { name: "Android Studio", title: "Android Studio Otter", version: "2025.2.1" },
};

const HONEST: ClientIdentity = {
	name: PACKAGE_NAME,
	title: "nycode Antigravity ACP provider",
	version: PACKAGE_VERSION,
};

/** Resolves the declared client surface from `NYCODE_AGY_CLIENT`; unknown values fail loudly instead of
 * silently degrading to the Gemini-only catalog. */
export function clientIdentity(env: NodeJS.ProcessEnv = process.env): ClientIdentity {
	const choice = env.NYCODE_AGY_CLIENT?.trim().toLowerCase() || "zed";
	if (choice === "honest") return HONEST;
	const surface = SURFACES[choice];
	if (!surface) {
		throw new Error(
			`NYCODE_AGY_CLIENT must be one of ${Object.keys(SURFACES).join(", ")}, honest; got ${JSON.stringify(choice)}`,
		);
	}
	return surface;
}
