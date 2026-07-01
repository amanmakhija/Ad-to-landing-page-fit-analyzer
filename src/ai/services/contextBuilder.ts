import type { LandingPageSections } from "@/scraper/extract";
import { getMissingSections } from "@/scraper/extract";

export interface AdImageInput {
  dataUrl: string;
  name?: string;
}

export interface AnalysisContext {
  landingUrl: string;
  landingSummary: string;
  missingSections: string[];
  adText: string;
  adImages: AdImageInput[];
  landingPageTitle: string | null;
}

function formatSection(label: string, content: string | null): string {
  return `### ${label}\n${content ?? "[Missing — not found on the landing page]"}`;
}

/**
 * Turns the raw scraped sections into a single normalized "landing summary"
 * block, plus the list of sections that were not found at all. This is the
 * artifact the prompt builder hands to the model — never raw HTML.
 */
export function buildAnalysisContext(params: {
  landingUrl: string;
  sections: LandingPageSections;
  adCopy: string;
  adImages: AdImageInput[];
}): AnalysisContext {
  const { landingUrl, sections, adCopy, adImages } = params;
  const missingSections = getMissingSections(sections);

  const landingSummary = [
    sections.title ? `Page title: ${sections.title}` : null,
    sections.metaDescription ? `Meta description: ${sections.metaDescription}` : null,
    formatSection("Navigation", sections.navigation),
    formatSection("Hero (above the fold)", sections.hero),
    sections.cta.length
      ? `### CTAs found on page\n${sections.cta.map((c) => `- "${c}"`).join("\n")}`
      : "### CTAs found on page\n[Missing — no clear call-to-action detected]",
    formatSection("Features", sections.features),
    formatSection("Pricing", sections.pricing),
    formatSection("Trust Signals", sections.trustSignals),
    formatSection("Testimonials", sections.testimonials),
    formatSection("FAQ", sections.faq),
    formatSection("Footer", sections.footer),
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    landingUrl,
    landingSummary,
    missingSections,
    adText: adCopy.trim(),
    adImages,
    landingPageTitle: sections.title,
  };
}
