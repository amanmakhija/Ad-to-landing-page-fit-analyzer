/** Collapse whitespace and strip control characters from scraped text. */
export function normalizeText(input: string): string {
  return input
    .replace(/\u00a0/g, " ")
    .replace(/[\t\r]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .replace(/[ \u200b]{2,}/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

/** Truncate normalized text to a max length, breaking on a line boundary where possible. */
export function clampText(input: string, maxChars: number): string {
  if (input.length <= maxChars) return input;
  const slice = input.slice(0, maxChars);
  const lastBreak = slice.lastIndexOf("\n");
  return (lastBreak > maxChars * 0.6 ? slice.slice(0, lastBreak) : slice) + "\n…";
}

export function dedupeLines(input: string): string {
  const seen = new Set<string>();
  return input
    .split("\n")
    .filter((line) => {
      const key = line.toLowerCase().trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join("\n");
}
