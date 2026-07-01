const MAX_HTML_BYTES = 3_000_000; // 3MB cap to keep things fast and prevent abuse
const FETCH_TIMEOUT_MS = 12_000;

export class ScrapeError extends Error {
  constructor(
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

export async function fetchLandingPageHtml(url: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ScrapeError("That landing page URL isn't valid.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new ScrapeError("Only http and https URLs are supported.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        // A real UA avoids naive bot-blocking on most marketing sites.
        "User-Agent":
          "Mozilla/5.0 (compatible; HeliumFitAnalyzer/1.0; +https://helium.local/bot)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) {
      throw new ScrapeError(
        `The landing page responded with ${res.status}.`,
        res.status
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
