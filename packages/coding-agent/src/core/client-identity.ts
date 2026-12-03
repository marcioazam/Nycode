import { type ClientIdentity, NYCODE_ATTRIBUTION } from "@nycode/ai";
import { VERSION } from "../config.ts";

/**
 * How nycode's requests identify it to providers: a detailed `User-Agent` with nycode's version, and attribution to nycode as a
 * CLI agent.
 */
export function getClientIdentity(): ClientIdentity {
	return {
		userAgent: "detailed",
		version: VERSION,
		attribution: NYCODE_ATTRIBUTION,
	};
}
