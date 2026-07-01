import type { AiAnalysis } from "@/ai/schemas/analysis";

/** Mirrors the "cut this filler entirely" list in promptBuilder.ts SYSTEM_INSTRUCTIONS. */
const BANNED_PHRASES = [
  "creates friction",
  "leaves room for interpretation",
  "closing the gap",
  "closing this gap",
  "leverage",
  "seamless",
  "robust",
  "opportunity for improvement",
  "it's important to note",
  "it is important to note",
  "overall,",
];

/** Loosely matches the banned "The ad promises X. The landing page does Y. However, Z." template. */
const TEMPLATE_PATTERN = /^the ad\b.{0,160}?\.\s*(the (landing page|page))\b/i;

export interface VoiceCheckResult {
  bannedPhraseHits: { field: string; phrase: string }[];
  templatedFieldCount: number;
  templatedFieldTotal: number;
  reasonFields: string[];
}

function collectReasoningFields(
  analysis: AiAnalysis,
): { field: string; text: string }[] {
  const fields: { field: string; text: string }[] = [];
  for (const [dim, val] of Object.entries(analysis.scores)) {
    fields.push({ field: `scores.${dim}.reasoning`, text: val.reasoning });
  }
  analysis.mismatches.forEach((m, i) =>
    fields.push({ field: `mismatches[${i}].explanation`, text: m.explanation }),
  );
  analysis.recommendations.forEach((r, i) =>
    fields.push({ field: `recommendations[${i}].reason`, text: r.reason }),
  );
  fields.push({ field: "summary", text: analysis.summary });
  return fields;
}

/**
 * Not a hard pass/fail gate on its own — LLM output has natural variance — but
 * printed as a warning signal so a prompt regression toward "GPT voice" shows
 * up in eval output instead of only being caught by eyeballing a report.
 */
export function runVoiceCheck(analysis: AiAnalysis): VoiceCheckResult {
  const fields = collectReasoningFields(analysis);
  const bannedPhraseHits: { field: string; phrase: string }[] = [];
  let templatedFieldCount = 0;

  for (const { field, text } of fields) {
    const lower = text.toLowerCase();
    for (const phrase of BANNED_PHRASES) {
      if (lower.includes(phrase)) bannedPhraseHits.push({ field, phrase });
    }
    if (TEMPLATE_PATTERN.test(text)) templatedFieldCount++;
  }

  return {
    bannedPhraseHits,
    templatedFieldCount,
    templatedFieldTotal: fields.length,
    reasonFields: fields.map((f) => f.field),
  };
}
