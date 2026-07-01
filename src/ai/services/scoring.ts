import type { AiAnalysis } from "@/ai/schemas/analysis";

/**
 * Weighting for the six comparison dimensions. Messaging and Offer carry
 * the most weight because a mismatch there is the most common reason an ad
 * "lies" to the click. Trust carries the least because it's often partially
 * compensated for elsewhere on the page (e.g. in a footer or pricing block).
 * Documented in docs/llm-design.md - change both places together.
 */
export const SCORE_WEIGHTS = {
  messaging: 0.25,
  offer: 0.2,
  cta: 0.15,
  aboveTheFold: 0.15,
  persona: 0.15,
  trust: 0.1,
} as const;

export function computeOverallMatchScore(scores: AiAnalysis["scores"]): number {
  const weightedSum =
    scores.messaging.score * SCORE_WEIGHTS.messaging +
    scores.offer.score * SCORE_WEIGHTS.offer +
    scores.cta.score * SCORE_WEIGHTS.cta +
    scores.aboveTheFold.score * SCORE_WEIGHTS.aboveTheFold +
    scores.persona.score * SCORE_WEIGHTS.persona +
    scores.trust.score * SCORE_WEIGHTS.trust;

  return Math.round(weightedSum);
}

export type ScoreBand =
  | "exceptional"
  | "strong"
  | "good"
  | "fair"
  | "weak"
  | "poor";

export function getScoreBand(score: number): ScoreBand {
  if (score >= 90) return "exceptional";
  if (score >= 80) return "strong";
  if (score >= 70) return "good";
  if (score >= 60) return "fair";
  if (score >= 40) return "weak";
  return "poor";
}

export const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  exceptional: "Exceptional alignment",
  strong: "Strong alignment",
  good: "Good alignment",
  fair: "Fair alignment",
  weak: "Weak alignment",
  poor: "Poor alignment",
};

export const SCORE_BAND_COLOR_VAR: Record<ScoreBand, string> = {
  exceptional: "var(--score-excellent)",
  strong: "var(--score-strong)",
  good: "var(--score-strong)",
  fair: "var(--score-fair)",
  weak: "var(--score-weak)",
  poor: "var(--score-poor)",
};
