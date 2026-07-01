import { describe, it, expect } from "vitest";
import {
  computeOverallMatchScore,
  getScoreBand,
  SCORE_WEIGHTS,
} from "@/ai/services/scoring";
import type { AiAnalysis } from "@/ai/schemas/analysis";

function dim(score: number) {
  return { score, reasoning: "", adEvidence: "", landingEvidence: "" };
}

describe("computeOverallMatchScore", () => {
  it("returns the same score for all-equal dimensions regardless of weighting", () => {
    const scores: AiAnalysis["scores"] = {
      messaging: dim(80),
      persona: dim(80),
      offer: dim(80),
      trust: dim(80),
      cta: dim(80),
      aboveTheFold: dim(80),
    };
    expect(computeOverallMatchScore(scores)).toBe(80);
  });

  it("weights messaging and offer more heavily than trust", () => {
    // Messaging maxed, everything else at zero — the weighted result should
    // roughly equal messaging's weight * 100, not a plain average (which
    // would be 100/6 ≈ 16.7).
    const messagingOnly: AiAnalysis["scores"] = {
      messaging: dim(100),
      persona: dim(0),
      offer: dim(0),
      trust: dim(0),
      cta: dim(0),
      aboveTheFold: dim(0),
    };
    const trustOnly: AiAnalysis["scores"] = {
      messaging: dim(0),
      persona: dim(0),
      offer: dim(0),
      trust: dim(100),
      cta: dim(0),
      aboveTheFold: dim(0),
    };

    const messagingScore = computeOverallMatchScore(messagingOnly);
    const trustScore = computeOverallMatchScore(trustOnly);

    expect(messagingScore).toBeGreaterThan(trustScore);
    expect(messagingScore).toBe(Math.round(SCORE_WEIGHTS.messaging * 100));
    expect(trustScore).toBe(Math.round(SCORE_WEIGHTS.trust * 100));
  });

  it("weights sum to 1 so a perfect report scores exactly 100", () => {
    const totalWeight = Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(totalWeight).toBeCloseTo(1, 5);

    const perfect: AiAnalysis["scores"] = {
      messaging: dim(100),
      persona: dim(100),
      offer: dim(100),
      trust: dim(100),
      cta: dim(100),
      aboveTheFold: dim(100),
    };
    expect(computeOverallMatchScore(perfect)).toBe(100);
  });

  it("rounds to the nearest integer", () => {
    const scores: AiAnalysis["scores"] = {
      messaging: dim(77),
      persona: dim(63),
      offer: dim(81),
      trust: dim(45),
      cta: dim(90),
      aboveTheFold: dim(58),
    };
    const result = computeOverallMatchScore(scores);
    expect(Number.isInteger(result)).toBe(true);
  });
});

describe("getScoreBand", () => {
  it.each([
    [100, "exceptional"],
    [90, "exceptional"],
    [89, "strong"],
    [80, "strong"],
    [79, "good"],
    [70, "good"],
    [69, "fair"],
    [60, "fair"],
    [59, "weak"],
    [40, "weak"],
    [39, "poor"],
    [0, "poor"],
  ] as const)("scores %i as band %s", (score, band) => {
    expect(getScoreBand(score)).toBe(band);
  });
});
