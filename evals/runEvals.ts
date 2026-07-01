/**
 * Eval harness for the fit-analysis pipeline.
 *
 * Runs a small fixed set of ad/landing-page pairs (evals/cases.ts) through
 * the REAL scraping + prompt + model pipeline, then asserts:
 *   - the overall score lands in the expected band range
 *   - specific dimensions land at/above or at/below expected bands
 *   - dimensions that should show a missing landing-page section actually do
 *   - reasoning text isn't riddled with banned filler phrases or the
 *     formulaic "The ad X. The landing page Y." template in every field
 *
 * This exists to catch prompt or scoring regressions automatically instead
 * of relying on eyeballing one report. It is NOT a substitute for human
 * review of report quality — LLM output has real variance run to run — but
 * it turns "does this still work" into something you can run in a minute
 * instead of manually reading a report every time you touch the prompt.
 *
 * Usage:
 *   npm run eval   (reads OPENAI_API_KEY from .env.local automatically)
 */
import * as path from "path";
import { config as loadEnv } from "dotenv";

// tsx runs this script standalone — Next.js's automatic .env.local loading
// only applies inside `next dev` / `next build`, so load the same file
// explicitly here.
loadEnv({ path: path.resolve(__dirname, "../.env.local") });

import {
  extractLandingPageSections,
  getMissingSections,
} from "../src/scraper/extract";
import { buildAnalysisContext } from "../src/ai/services/contextBuilder";
import { streamAnalysis } from "../src/ai/services/openaiClient";
import {
  computeOverallMatchScore,
  getScoreBand,
  type ScoreBand,
} from "../src/ai/services/scoring";
import type { AiAnalysis } from "../src/ai/schemas/analysis";
import { evalCases, bandIndex, type EvalCase } from "./cases";
import { runVoiceCheck } from "./voiceCheck";

const RESET = "\x1b[0m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const DIM = "\x1b[2m";

function bandInRange(
  band: ScoreBand,
  [min, max]: [ScoreBand, ScoreBand],
): boolean {
  const i = bandIndex(band);
  return i >= bandIndex(min) && i <= bandIndex(max);
}

interface CaseFailure {
  reason: string;
}

async function runCase(
  testCase: EvalCase,
): Promise<{ failures: CaseFailure[]; analysis: AiAnalysis; overall: number }> {
  const sections = extractLandingPageSections(testCase.html);
  const missingSections = getMissingSections(sections);

  const context = buildAnalysisContext({
    landingUrl: testCase.landingUrl,
    sections,
    adCopy: testCase.adCopy,
    adImages: [],
  });

  const { final } = streamAnalysis(context);
  const analysis = await final;
  const overall = computeOverallMatchScore(analysis.scores);
  const overallBand = getScoreBand(overall);

  const failures: CaseFailure[] = [];

  if (!bandInRange(overallBand, testCase.expect.overallBandRange)) {
    failures.push({
      reason: `overall score ${overall} (${overallBand}) not in expected range [${testCase.expect.overallBandRange.join(", ")}]`,
    });
  }

  for (const [dim, maxBand] of Object.entries(testCase.expect.maxBand ?? {})) {
    const dimScore = analysis.scores[dim as keyof AiAnalysis["scores"]].score;
    const dimBand = getScoreBand(dimScore);
    if (bandIndex(dimBand) > bandIndex(maxBand as ScoreBand)) {
      failures.push({
        reason: `${dim} scored ${dimScore} (${dimBand}), expected at most ${maxBand}`,
      });
    }
  }

  for (const [dim, minBand] of Object.entries(testCase.expect.minBand ?? {})) {
    const dimScore = analysis.scores[dim as keyof AiAnalysis["scores"]].score;
    const dimBand = getScoreBand(dimScore);
    if (bandIndex(dimBand) < bandIndex(minBand as ScoreBand)) {
      failures.push({
        reason: `${dim} scored ${dimScore} (${dimBand}), expected at least ${minBand}`,
      });
    }
  }

  for (const dim of testCase.expect.mustBeMissingOn ?? []) {
    const evidence =
      analysis.scores[dim as keyof AiAnalysis["scores"]].landingEvidence;
    if (evidence.trim().toLowerCase() !== "missing") {
      failures.push({
        reason: `${dim}.landingEvidence expected to be "Missing", got "${evidence}"`,
      });
    }
  }

  if (missingSections.length === 0 && testCase.expect.mustBeMissingOn?.length) {
    // Sanity check on the fixture itself, not the model — if this fires, the
    // HTML fixture is providing content the case assumes is absent.
    failures.push({
      reason: `fixture warning: scraper found all sections, but case expects a Missing dimension`,
    });
  }

  return { failures, analysis, overall };
}

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.error(
      `${RED}OPENAI_API_KEY is not set. Evals call the real model and need it.${RESET}`,
    );
    process.exit(1);
  }

  console.log(`Running ${evalCases.length} eval case(s)…\n`);

  let passCount = 0;
  let failCount = 0;

  for (const testCase of evalCases) {
    process.stdout.write(
      `${DIM}${testCase.id}${RESET} — ${testCase.description}\n`,
    );
    try {
      const { failures, analysis, overall } = await runCase(testCase);
      const voice = runVoiceCheck(analysis);

      if (failures.length === 0) {
        passCount++;
        console.log(`  ${GREEN}PASS${RESET}  overall=${overall}`);
      } else {
        failCount++;
        console.log(`  ${RED}FAIL${RESET}  overall=${overall}`);
        for (const f of failures)
          console.log(`    ${RED}✗${RESET} ${f.reason}`);
      }

      if (voice.bannedPhraseHits.length > 0) {
        console.log(`  ${YELLOW}⚠ voice: banned phrase(s) found${RESET}`);
        for (const hit of voice.bannedPhraseHits) {
          console.log(`    ${YELLOW}-${RESET} "${hit.phrase}" in ${hit.field}`);
        }
      }
      if (voice.templatedFieldCount >= 3) {
        console.log(
          `  ${YELLOW}⚠ voice: ${voice.templatedFieldCount}/${voice.templatedFieldTotal} fields match the formulaic "The ad X. The landing page Y." template${RESET}`,
        );
      }
    } catch (err) {
      failCount++;
      console.log(
        `  ${RED}ERROR${RESET} ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    console.log("");
  }

  console.log(
    `${passCount} passed, ${failCount} failed out of ${evalCases.length}`,
  );
  process.exit(failCount > 0 ? 1 : 0);
}

main();
