import { assertPublicHostname, SsrfBlockedError } from "./ssrfGuard";

const MAX_HTML_BYTES = 3_000_000; // 3MB cap to keep things fast and prevent abuse
const FETCH_TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;

export class ScrapeError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

function assertHttpUrl(url: URL): void {
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new ScrapeError("Only http and https URLs are supported.");
  }
}

export async function fetchLandingPageHtml(url: string): Promise<string> {
  let current: URL;
  try {
    current = new URL(url);
  } catch {
    throw new ScrapeError("That landing page URL isn't valid.");
  }
  assertHttpUrl(current);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let res: Response | null = null;

    // Manual redirect handling: each hop is re-validated against the SSRF
    // guard before being followed, since an attacker-controlled redirect
    // (302 → http://169.254.169.254/...) would otherwise bypass a check
    // done only on the original URL.
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      try {
        await assertPublicHostname(current.hostname);
      } catch (err) {
        if (err instanceof SsrfBlockedError) throw new ScrapeError(err.message);
        throw err;
      }

      const attempt = await fetch(current.toString(), {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          // A real UA avoids naive bot-blocking on most marketing sites.
          "User-Agent":
            "Mozilla/5.0 (compatible; HeliumFitAnalyzer/1.0; +https://helium.local/bot)",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      const isRedirect = attempt.status >= 300 && attempt.status < 400;
      const location = attempt.headers.get("location");

      if (isRedirect && location) {
        if (hop === MAX_REDIRECTS) {
          throw new ScrapeError(
            "Too many redirects fetching that landing page.",
          );
        }
        current = new URL(location, current);
        assertHttpUrl(current);
        continue;
      }

      res = attempt;
      break;
    }

    if (!res) {
      throw new ScrapeError("Couldn't reach that landing page.");
    }

    if (!res.ok) {
      throw new ScrapeError(
        `The landing page responded with ${res.status}.`,
        res.status,
      );
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("xhtml")) {
      throw new ScrapeError("That URL doesn't appear to return an HTML page.");
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return await res.text();
    }

    const decoder = new TextDecoder();
    let html = "";
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_HTML_BYTES) {
        controller.abort();
        break;
      }
      html += decoder.decode(value, { stream: true });
    }
    return html;
  } catch (err) {
    if (err instanceof ScrapeError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ScrapeError("Timed out fetching the landing page.");
    }
    throw new ScrapeError("Couldn't reach that landing page.");
  } finally {
    clearTimeout(timeout);
  }
}
