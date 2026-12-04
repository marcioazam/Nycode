/**
 * Address classification for the SSRF guards (web fetch, sandbox egress proxy) and a DNS lookup pinned to the
 * addresses a guard checked. One owner: the two guards must agree on what "private" means.
 */

import type { LookupAddress } from "node:dns";
import type { LookupFunction } from "node:net";

/**
 * Lowercase, without brackets or zone, and for IPv6 in the WHATWG URL serialization: one text per address, so
 * `0:0:0:0:0:0:0:1`, `::ffff:127.0.0.1` and `::1` cannot dodge a comparison by spelling.
 */
function canonicalAddress(ip: string): string {
	const [addr = ""] = ip
		.trim()
		.toLowerCase()
		.replace(/^\[|\]$/g, "")
		.split("%");
	if (!addr.includes(":")) return addr;
	try {
		return new URL(`http://[${addr}]`).hostname.slice(1, -1);
	} catch {
		return addr;
	}
}

/**
 * The IPv4 inside an IPv4-mapped (`::ffff:`), NAT64 (`64:ff9b::`) or deprecated IPv4-compatible (`::`) address, in
 * canonical form (the URL serializer writes the low 32 bits as two hex groups).
 */
function embeddedIpv4(addr: string): string | undefined {
	const hex = /^(?:::ffff:|64:ff9b::|::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(addr);
	const hiText = hex?.[1];
	const loText = hex?.[2];
	if (hiText === undefined || loText === undefined) return undefined;
	const hi = Number.parseInt(hiText, 16);
	const lo = Number.parseInt(loText, 16);
	return `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;
}

/** The four octets of a dotted IPv4, or undefined when `addr` is not one. */
function ipv4Octets(addr: string): [number, number, number, number] | undefined {
	const parts = addr.split(".");
	if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return undefined;
	const [a = -1, b = -1, c = -1, d = -1] = parts.map(Number);
	return [a, b, c, d].every((octet) => octet <= 255) ? [a, b, c, d] : undefined;
}

/** True for 127.0.0.0/8 and ::1, in any spelling, including IPv4 embedded in IPv6. */
export function isLoopbackAddress(ip: string): boolean {
	const addr = canonicalAddress(ip);
	if (addr === "::1") return true;
	const v4 = embeddedIpv4(addr) ?? addr;
	return ipv4Octets(v4)?.[0] === 127;
}

/** SSRF guard: true for loopback, RFC1918, link-local, CGNAT, and private IPv6 ranges. Fails closed on unparseable input. */
export function isPrivateAddress(ip: string): boolean {
	const addr = canonicalAddress(ip);
	if (addr.includes(":")) {
		const embedded = embeddedIpv4(addr);
		if (embedded) return isPrivateAddress(embedded);
		if (addr === "::1" || addr === "::") return true;
		if (/^fe[89ab]/.test(addr)) return true; // link-local fe80::/10
		if (/^fe[cdef]/.test(addr)) return true; // site-local fec0::/10, deprecated but still routed
		if (addr.startsWith("ff")) return true; // multicast ff00::/8
		return /^f[cd]/.test(addr); // unique local fc00::/7
	}
	const octets = ipv4Octets(addr);
	if (!octets) return true;
	const [a, b, c] = octets;
	if (a === 0 || a === 10 || a === 127) return true;
	if (a === 169 && b === 254) return true;
	if (a === 172 && b >= 16 && b <= 31) return true;
	if (a === 192 && b === 168) return true;
	if (a === 192 && b === 0 && c === 0) return true; // protocol assignments 192.0.0/24
	if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking 198.18/15
	if (a >= 224) return true; // multicast 224/4, reserved 240/4, broadcast 255.255.255.255
	return a === 100 && b >= 64 && b <= 127; // CGNAT 100.64/10
}

/** A lookup that always yields `addresses`, so the socket cannot resolve the host again. */
export function pinnedLookup(addresses: LookupAddress[]): LookupFunction {
	return (_hostname, options, callback) => {
		if (options.all) {
			callback(null, addresses);
			return;
		}
		const [first] = addresses;
		if (first === undefined) {
			callback(new Error("No pinned address to connect to"), "");
			return;
		}
		callback(null, first.address, first.family);
	};
}
