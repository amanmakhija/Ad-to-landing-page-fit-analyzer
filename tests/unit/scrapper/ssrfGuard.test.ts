import { describe, it, expect } from "vitest";
import { assertPublicHostname } from "@/scraper/ssrfGuard";

// dns.lookup() on a literal IP resolves without an actual network query, so
// these stay fast and deterministic in CI — no reliance on real DNS.
describe("assertPublicHostname", () => {
  const blocked = [
    "127.0.0.1", // loopback
    "localhost",
    "10.0.0.5", // private
    "172.16.0.1", // private
    "192.168.1.1", // private
    "169.254.169.254", // cloud metadata endpoint — the classic SSRF target
    "0.0.0.0",
    "::1", // IPv6 loopback
  ];

  const allowed = [
    "8.8.8.8", // public (Google DNS)
    "1.1.1.1", // public (Cloudflare DNS)
  ];

  it.each(blocked)("blocks %s", async (host) => {
    await expect(assertPublicHostname(host)).rejects.toThrow();
  });

  it.each(allowed)("allows %s", async (host) => {
    await expect(assertPublicHostname(host)).resolves.toBeUndefined();
  });
});
