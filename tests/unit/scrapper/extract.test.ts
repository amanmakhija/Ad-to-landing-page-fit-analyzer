import { describe, it, expect } from "vitest";
import {
  extractLandingPageSections,
  getMissingSections,
} from "@/scraper/extract";

const FULL_PAGE_HTML = `
  <html><head><title>Acme — Ship faster</title>
  <meta name="description" content="Acme helps teams ship faster." />
  </head>
  <body>
    <nav><a href="/">Acme</a><a href="/pricing">Pricing</a></nav>
    <section class="hero">
      <h1>Ship faster with Acme</h1>
      <p>Acme automates your release pipeline.</p>
      <a href="/signup">Get started</a>
    </section>
    <section class="features">
      <h2>Features</h2>
      <p>Automated deploys, rollback, and monitoring built in.</p>
    </section>
    <section class="pricing">
      <h2>Pricing</h2>
      <p>Plans start at $29/mo. Free trial available.</p>
    </section>
    <section class="trust">
      <h2>Trusted by thousands of teams</h2>
      <p>4,000+ engineering teams ship with Acme every day.</p>
    </section>
    <section class="testimonials">
      <h2>What customers say</h2>
      <p>"Acme cut our deploy time in half." — a happy customer review.</p>
    </section>
    <section class="faq">
      <h2>Frequently Asked Questions</h2>
      <p>Is there a free trial? Yes, 14 days, no card required.</p>
    </section>
    <footer><p>© Acme Inc.</p></footer>
  </body></html>
`;

const SPARSE_PAGE_HTML = `
  <html><head><title>Bare Page</title></head>
  <body>
    <h1>Welcome</h1>
    <p>Nothing else here.</p>
  </body></html>
`;

describe("extractLandingPageSections", () => {
  it("extracts title and meta description", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(sections.title).toContain("Acme");
    expect(sections.metaDescription).toContain("Acme helps teams ship faster");
  });

  it("extracts the hero from the first h1 and its container", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(sections.hero).toContain("Ship faster with Acme");
  });

  it("finds CTAs matching common call-to-action phrasing", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(sections.cta.some((c) => /get started/i.test(c))).toBe(true);
  });

  it("finds pricing, trust, testimonials, and FAQ via keyword matching", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(sections.pricing).toContain("$29/mo");
    expect(sections.trustSignals).toMatch(/trusted by|4,000\+/i);
    expect(sections.testimonials).toContain("cut our deploy time");
    expect(sections.faq).toContain("free trial");
  });

  it("extracts navigation and footer", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(sections.navigation).toContain("Pricing");
    expect(sections.footer).toContain("Acme Inc");
  });

  it("returns null for sections that genuinely aren't present, rather than guessing", () => {
    const sections = extractLandingPageSections(SPARSE_PAGE_HTML);
    expect(sections.pricing).toBeNull();
    expect(sections.trustSignals).toBeNull();
    expect(sections.testimonials).toBeNull();
    expect(sections.faq).toBeNull();
    expect(sections.cta).toEqual([]);
  });
});

describe("getMissingSections", () => {
  it("reports no missing sections for a complete page", () => {
    const sections = extractLandingPageSections(FULL_PAGE_HTML);
    expect(getMissingSections(sections)).toEqual([]);
  });

  it("reports every absent section for a sparse page, including CTA", () => {
    const sections = extractLandingPageSections(SPARSE_PAGE_HTML);
    const missing = getMissingSections(sections);
    expect(missing).toContain("Pricing");
    expect(missing).toContain("Trust Signals");
    expect(missing).toContain("Testimonials");
    expect(missing).toContain("FAQ");
    expect(missing).toContain("CTA");
  });
});
