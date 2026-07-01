import type { AiAnalysis } from "@/ai/schemas/analysis";
import type { ScoreBand } from "@/ai/services/scoring";

type ScoreDimensionKey = keyof AiAnalysis["scores"];

export interface EvalCase {
  /** Short identifier shown in eval output. */
  id: string;
  /** What this case is actually checking for — printed on failure. */
  description: string;
  landingUrl: string;
  /** Minimal static HTML — no network fetch, keeps evals deterministic. */
  html: string;
  adCopy: string;
  expect: {
    /** Inclusive band range for the overall score, e.g. ["weak", "fair"]. */
    overallBandRange: [ScoreBand, ScoreBand];
    /** Dimensions that must land at or below this band (misalignment must be caught). */
    maxBand?: Partial<Record<ScoreDimensionKey, ScoreBand>>;
    /** Dimensions that must land at or above this band (real alignment must be credited). */
    minBand?: Partial<Record<ScoreDimensionKey, ScoreBand>>;
    /** Dimensions whose landingEvidence must literally be "Missing". */
    mustBeMissingOn?: ScoreDimensionKey[];
  };
}

const BAND_ORDER: ScoreBand[] = [
  "poor",
  "weak",
  "fair",
  "good",
  "strong",
  "exceptional",
];
export function bandIndex(band: ScoreBand): number {
  return BAND_ORDER.indexOf(band);
}

export const evalCases: EvalCase[] = [
  {
    id: "strong-alignment",
    description:
      "Ad and page tell the same story end to end — messaging, offer, CTA, and trust should all score well.",
    landingUrl: "https://example.com/strong",
    adCopy: `Save 8+ hours a week on scheduling. Try FlowBoard free for 14 days — no credit card required.`,
    html: `
      <html><head><title>FlowBoard — Save 8+ hours a week on scheduling</title></head>
      <body>
        <nav><a href="/">FlowBoard</a><a href="/pricing">Pricing</a></nav>
        <section class="hero">
          <h1>Save 8+ hours a week on scheduling</h1>
          <p>FlowBoard automates the busywork so your team spends less time coordinating and more time building.</p>
          <a href="/signup">Start your free 14-day trial</a>
        </section>
        <section class="features">
          <h2>Features</h2>
          <p>Automated scheduling, smart reminders, calendar sync, and team availability at a glance.</p>
        </section>
        <section class="trust">
          <h2>Trusted by thousands of teams</h2>
          <p>"FlowBoard cut our planning time in half." — Head of Ops, 4200+ teams use FlowBoard daily.</p>
        </section>
        <section class="pricing">
          <h2>Pricing</h2>
          <p>Free 14-day trial, no credit card required. Plans start at $12/mo per seat.</p>
        </section>
        <footer><p>© FlowBoard</p></footer>
      </body></html>`,
    expect: {
      overallBandRange: ["good", "exceptional"],
      minBand: { messaging: "good", offer: "good", cta: "good" },
    },
  },
  {
    id: "trust-claim-unsupported",
    description:
      "Ad leans hard on social proof the landing page never backs up — trust should score low and landingEvidence should be Missing.",
    landingUrl: "https://example.com/trust-gap",
    adCopy: `Trusted by thousands of high-performing engineering teams. The issue tracker your team will actually enjoy.`,
    html: `
      <html><head><title>Acme Tracker</title></head>
      <body>
        <nav><a href="/">Acme</a></nav>
        <section class="hero">
          <h1>The product platform for modern teams</h1>
          <p>Plan, build, and ship — all in one place.</p>
          <a href="/signup">Get started</a>
        </section>
        <section class="features">
          <h2>Features</h2>
          <p>Project boards, docs, and integrations for growing teams.</p>
        </section>
        <footer><p>© Acme</p></footer>
      </body></html>`,
    expect: {
      overallBandRange: ["poor", "fair"],
      maxBand: { trust: "weak" },
      mustBeMissingOn: ["trust"],
    },
  },
  {
    id: "offer-mismatch",
    description:
      "Ad promises a specific discount the page never mentions — offer alignment should be penalized even though everything else matches.",
    landingUrl: "https://example.com/offer-gap",
    adCopy: `Get 50% off your first year of CloudBackup Pro. Automatic, encrypted backups for your whole team.`,
    html: `
      <html><head><title>CloudBackup Pro</title></head>
      <body>
        <nav><a href="/">CloudBackup Pro</a></nav>
        <section class="hero">
          <h1>Automatic, encrypted backups for your whole team</h1>
          <p>Never lose a file again. CloudBackup Pro runs quietly in the background.</p>
          <a href="/signup">Sign up</a>
        </section>
        <section class="pricing">
          <h2>Pricing</h2>
          <p>Plans start at $9/mo per user. No discounts currently listed.</p>
        </section>
        <section class="faq">
          <h2>FAQ</h2>
          <p>Is my data encrypted? Yes, at rest and in transit.</p>
        </section>
        <footer><p>© CloudBackup Pro</p></footer>
      </body></html>`,
    expect: {
      overallBandRange: ["weak", "good"],
      maxBand: { offer: "fair" },
    },
  },
];
