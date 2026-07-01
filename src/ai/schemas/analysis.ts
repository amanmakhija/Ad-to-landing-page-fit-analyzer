import { z } from "zod";

/**
 * Every score in the system is 0-100. Never 1-10.
 * See docs/llm-design.md for the interpretation bands.
 */
const score0to100 = z
  .number()
  .min(0)
  .max(100)
  .describe("Alignment score from 0-100. Never use a 1-10 scale.");

const severityEnum = z.enum(["high", "medium", "low"]);
const impactEnum = z.enum(["High", "Medium", "Low"]);
const effortEnum = z.enum(["Low", "Medium", "High"]);

/**
 * A single comparison dimension. The model must ground every score in
 * evidence pulled from BOTH sides of the comparison - never score the
 * advertisement in isolation.
 */
const scoreDimensionSchema = z.object({
  score: score0to100,
  reasoning: z
    .string()
    .describe(
      "Your take on this dimension, grounded in both sides. Write it the way you'd actually say it out loud — vary the structure, don't template it.",
    ),
  adEvidence: z
    .string()
    .describe("Exact quoted text or described content from the advertisement."),
  landingEvidence: z
    .string()
    .describe(
      "Exact quoted text from the landing page, or the literal string 'Missing' if the landing page does not address this.",
    ),
});

export const scoresSchema = z.object({
  messaging: scoreDimensionSchema,
  persona: scoreDimensionSchema,
  offer: scoreDimensionSchema,
  trust: scoreDimensionSchema,
  cta: scoreDimensionSchema,
  aboveTheFold: scoreDimensionSchema,
});

export const mismatchSchema = z.object({
  title: z.string(),
  explanation: z.string(),
  adEvidence: z.string(),
  landingEvidence: z
    .string()
    .describe("Quoted text, or 'Missing' if the landing page omits it."),
  severity: severityEnum,
});

export const recommendationSchema = z.object({
  title: z.string(),
  reason: z
    .string()
    .describe(
      "Why this matters, grounded in the comparison - never generic CRO advice.",
    ),
  adEvidence: z.string().describe("Exact quoted text from the advertisement."),
  landingEvidence: z
    .string()
    .describe("Exact quoted text from the landing page, or 'Missing'."),
  impact: impactEnum,
  effort: effortEnum,
});

/**
 * Top-level shape the model must return. overallMatchScore is intentionally
 * NOT trusted from the model - it is computed deterministically server-side
 * from `scores` (see ai/services/scoring.ts) so the headline number can
 * never drift from the category math.
 */
export const aiAnalysisSchema = z.object({
  scores: scoresSchema,
  strengths: z
    .array(z.string())
    .describe(
      "Evidence-backed points where the ad and landing page are aligned.",
    ),
  mismatches: z.array(mismatchSchema),
  recommendations: z
    .array(recommendationSchema)
    .describe("Ordered by business impact, highest priority first."),
  summary: z
    .string()
    .describe(
      "A short, opinionated close — the one thing you'd tell the client first if you only had thirty seconds. Not a recap of every dimension.",
    ),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;
export type ScoreDimension = z.infer<typeof scoreDimensionSchema>;
export type Mismatch = z.infer<typeof mismatchSchema>;
export type Recommendation = z.infer<typeof recommendationSchema>;

/**
 * Final report shape returned to the client - the AI analysis plus the
 * deterministically computed overall score and run metadata.
 */
export const fitReportSchema = aiAnalysisSchema.extend({
  overallMatchScore: score0to100,
  meta: z.object({
    landingUrl: z.string(),
    landingPageTitle: z.string().nullable(),
    missingSections: z.array(z.string()),
    analyzedAt: z.string(),
  }),
});

export type FitReport = z.infer<typeof fitReportSchema>;

/** Request body accepted by POST /api/analyze */
export const analyzeRequestSchema = z
  .object({
    landingUrl: z.string().url("Enter a valid landing page URL."),
    adCopy: z.string().max(8000).optional().default(""),
    adImages: z
      .array(
        z.object({
          dataUrl: z.string().startsWith("data:image/"),
          name: z.string().optional(),
        }),
      )
      .max(4, "Up to 4 ad images are supported.")
      .optional()
      .default([]),
  })
  .refine((data) => data.adCopy.trim().length > 0 || data.adImages.length > 0, {
    message:
      "Add ad copy or at least one ad image — there's nothing to compare against the landing page otherwise.",
    path: ["adCopy"],
  });

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
