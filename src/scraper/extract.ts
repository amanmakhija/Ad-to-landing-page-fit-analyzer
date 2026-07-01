import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import { clampText, dedupeLines, normalizeText } from "./normalize";

export interface LandingPageSections {
  title: string | null;
  metaDescription: string | null;
  hero: string | null;
  cta: string[];
  features: string | null;
  pricing: string | null;
  trustSignals: string | null;
  testimonials: string | null;
  faq: string | null;
  navigation: string | null;
  footer: string | null;
}

const SECTION_KEYS: (keyof Omit<
  LandingPageSections,
  "title" | "metaDescription" | "cta"
>)[] = [
  "hero",
  "features",
  "pricing",
  "trustSignals",
  "testimonials",
  "faq",
  "navigation",
  "footer",
];

const SECTION_LABEL: Record<(typeof SECTION_KEYS)[number], string> = {
  hero: "Hero",
  features: "Features",
  pricing: "Pricing",
  trustSignals: "Trust Signals",
  testimonials: "Testimonials",
  faq: "FAQ",
  navigation: "Navigation",
  footer: "Footer",
};

const KEYWORD_MATCHERS: Record<string, RegExp> = {
  pricing: /\b(pricing|plans?|cost|\$\d|\/mo|per month|free trial)\b/i,
  trustSignals:
    /\b(trusted by|as seen in|backed by|customers|featured in|security|compliant|certified|guarantee)\b/i,
  testimonials:
    /\b(testimonial|review|customer story|case study|said|★|stars)\b/i,
  faq: /\b(faq|frequently asked|questions)\b/i,
  features: /\b(features?|how it works|benefits|why choose|capabilities)\b/i,
};

const CTA_TEXT_PATTERN =
  /\b(get started|sign up|start(?:\s+\S+){0,2}\s+free|try(?:\s+\S+){0,2}\s+free|free trial|book a demo|request a demo|buy now|subscribe|join now|claim|download|contact sales|start now|learn more|start(?:\s+(?:your|a))?\s+trial|get access|join waitlist)\b/i;

function textOf($el: cheerio.Cheerio<AnyNode>): string {
  return normalizeText($el.text());
}

function pickBySelectors(
  $: cheerio.CheerioAPI,
  selectors: string[],
  minLength = 20,
): cheerio.Cheerio<AnyNode> | null {
  for (const sel of selectors) {
    const found = $(sel).first();
    if (found.length && textOf(found).length > minLength) return found;
  }
  return null;
}

function pickByHeadingKeyword(
  $: cheerio.CheerioAPI,
  pattern: RegExp,
): string | null {
  const matches: string[] = [];
  $("h1, h2, h3, [class*='heading'], [class*='title']").each((_, el) => {
    const heading = $(el);
    const headingText = textOf(heading);
    if (!pattern.test(headingText)) return;
    // Grab the heading plus its surrounding section/container for context.
    const container = heading.closest("section, div, article").first();
    const block = container.length ? container : heading.parent();
    const text = textOf(block.length ? block : heading);
    if (text) matches.push(text);
  });
  if (!matches.length) return null;
  return clampText(dedupeLines(matches.join("\n")), 1500);
}

function pickByBodyKeyword(
  $: cheerio.CheerioAPI,
  pattern: RegExp,
): string | null {
  const matches: string[] = [];
  $("section, div[class], article").each((_, el) => {
    if (matches.length >= 4) return;
    const node = $(el);
    // Avoid re-walking deeply nested duplicates by checking direct text density.
    const text = textOf(node);
    if (text.length < 40 || text.length > 1200) return;
    if (pattern.test(text)) matches.push(text);
  });
  if (!matches.length) return null;
  return clampText(dedupeLines(matches.slice(0, 3).join("\n---\n")), 1500);
}

export function extractLandingPageSections(html: string): LandingPageSections {
  const $ = cheerio.load(html);

  // Strip noise that pollutes text extraction.
  $("script, style, noscript, svg, iframe, template").remove();

  const title = normalizeText($("title").first().text()) || null;
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() ||
    $('meta[property="og:description"]').attr("content")?.trim() ||
    null;

  // --- Navigation ---
  const navEl = pickBySelectors(
    $,
    ["nav", "header nav", "[role='navigation']", "header"],
    5,
  );
  const navigation = navEl ? clampText(textOf(navEl), 600) : null;

  // --- Footer ---
  const footerEl = pickBySelectors($, ["footer", "[role='contentinfo']"], 5);
  const footer = footerEl ? clampText(textOf(footerEl), 600) : null;

  // --- Hero: first meaningful heading + surrounding content above the fold ---
  let hero: string | null = null;
  const h1 = $("h1").first();
  if (h1.length) {
    const container = h1
      .closest("section, header, div[class*='hero'], div[class*='banner']")
      .first();
    const scope = container.length ? container : h1.parent();
    hero = clampText(textOf(scope.length ? scope : h1), 1200);
  }
  if (!hero) {
    const fallback = pickBySelectors($, [
      "main > *:first-child",
      "body > *:first-child",
    ]);
    if (fallback) hero = clampText(textOf(fallback), 1200);
  }

  // --- CTAs: buttons / links matching common CTA verbs ---
  const ctaSet = new Set<string>();
  $("a, button").each((_, el) => {
    const node = $(el);
    const text = normalizeText(node.text());
    if (!text || text.length > 60) return;
    if (CTA_TEXT_PATTERN.test(text)) ctaSet.add(text);
  });
  const cta = Array.from(ctaSet).slice(0, 8);

  // --- Keyword-driven sections ---
  const features =
    pickByHeadingKeyword($, KEYWORD_MATCHERS.features) ??
    pickByBodyKeyword($, KEYWORD_MATCHERS.features);
  const pricing =
    pickByHeadingKeyword($, KEYWORD_MATCHERS.pricing) ??
    pickByBodyKeyword($, KEYWORD_MATCHERS.pricing);
  const trustSignals =
    pickByHeadingKeyword($, KEYWORD_MATCHERS.trustSignals) ??
    pickByBodyKeyword($, KEYWORD_MATCHERS.trustSignals);
  const testimonials =
    pickByHeadingKeyword($, KEYWORD_MATCHERS.testimonials) ??
    pickByBodyKeyword($, KEYWORD_MATCHERS.testimonials);
  const faq =
    pickByHeadingKeyword($, KEYWORD_MATCHERS.faq) ??
    pickByBodyKeyword($, KEYWORD_MATCHERS.faq);

  return {
    title,
    metaDescription,
    hero,
    cta,
    features,
    pricing,
    trustSignals,
    testimonials,
    faq,
    navigation,
    footer,
  };
}

/** Section keys (excluding CTA/title/meta) used to compute what's missing on the page. */
export function getMissingSections(sections: LandingPageSections): string[] {
  const missing = SECTION_KEYS.filter((key) => !sections[key]).map(
    (key) => SECTION_LABEL[key],
  );
  if (sections.cta.length === 0) missing.push("CTA");
  return missing;
}
