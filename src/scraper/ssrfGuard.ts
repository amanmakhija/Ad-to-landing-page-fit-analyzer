import { promises as dns } from "dns";

/**
 * Basic SSRF protection for the landing-page scraper. This server fetches
 * an arbitrary URL supplied by the client and returns its content — without
 * this check, someone could point `landingUrl` at http://localhost:PORT,
 * an internal service on the deployment's VPC, or a cloud metadata endpoint
 * (169.254.169.254) and use this route as a proxy into infrastructure that
 * should never be reachable from client input.
 *
 * Known limitation: this validates the resolved IP at request time, which
 * does not fully close DNS-rebinding attacks (an attacker-controlled DNS
 * record could resolve to a public IP during validation and a private one
 * at actual connection time, since Node's fetch() re-resolves the hostname
 * itself). Closing that gap needs connecting to a pre-resolved, pinned IP
 * directly, which isn't practical with the global `fetch` API. This check
 * is a meaningful baseline — it blocks the obvious cases — not a complete
 * defense; a production deployment fronting untrusted input at scale would
 * want an egress proxy or network-level allowlist in front of this instead.
 */

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)
  ) {
    return null;
  }
  return (
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  );
}

function inCidr(ipInt: number, base: string, prefix: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

// Private, loopback, link-local (incl. cloud metadata 169.254.169.254),
// carrier-grade NAT, and reserved/test ranges.
const PRIVATE_IPV4_RANGES: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function isPrivateIPv4(ip: string): boolean {
  const ipInt = ipv4ToInt(ip);
  if (ipInt === null) return true; // fail closed if unparsable
  return PRIVATE_IPV4_RANGES.some(([base, prefix]) =>
    inCidr(ipInt, base, prefix),
  );
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  // Unique local fc00::/7
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  // Link-local fe80::/10
  if (/^fe[89ab]/.test(lower)) return true;
  // IPv4-mapped ::ffff:a.b.c.d — validate the embedded IPv4 address
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  return false;
}

export class SsrfBlockedError extends Error {
  constructor() {
    super(
      "That URL points to a private or internal address, which isn't supported.",
    );
    this.name = "SsrfBlockedError";
  }
}

/** Resolves `hostname` and throws SsrfBlockedError if any resolved address is private/reserved. */
export async function assertPublicHostname(hostname: string): Promise<void> {
  let addresses: { address: string; family: number }[];
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch {
    // Unresolvable hostname — let the caller's fetch() surface the real
    // network error rather than masking it as an SSRF block.
    return;
  }

  for (const { address, family } of addresses) {
    const blocked =
      family === 4 ? isPrivateIPv4(address) : isPrivateIPv6(address);
    if (blocked) throw new SsrfBlockedError();
  }
}
