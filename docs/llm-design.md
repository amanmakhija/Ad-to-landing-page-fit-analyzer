# LLM design

## Model & API

Uses the OpenAI **Responses API** (`openai.responses.stream`) rather than
Chat Completions, for two reasons:
1. Native multi-part `input` content (text + `input_image`) for ad
   screenshots, in the same call as the text comparison.
2. Built-in structured-output streaming via `text.format` +
   `zodTextFormat()`, so the final `output_parsed` is already validated
   against the Zod schema rather than requiring a manual `JSON.parse` +
   schema check after the fact (we still re-validate with `.parse()` as a
   belt-and-suspenders check in `openaiClient.ts`).

Model is configurable via `OPENAI_MODEL` (default `gpt-4.1`) — any
Responses-API-compatible, vision-capable model works.

## Context construction (`contextBuilder.ts`)

Raw HTML is never sent to the model. `buildAnalysisContext()` turns the
cheerio-extracted `LandingPageSections` into a single normalized text block
with explicit `### Section` headers, and any section the scraper didn't find
is rendered as `[Missing — not found on the landing page]` rather than
omitted — an absence is information, not a gap in the prompt.

## Prompt structure (`promptBuilder.ts`)

**System instructions** establish the model's role and the non-negotiable
rules, in order:
1. Identity: "senior CRO consultant," comparison engine framing — explicitly
   forbidden from grading the ad or the page in isolation.
2. Scoring rules: 0-100 scale only, the six score bands, mandatory
   evidence-from-both-sides for every score, and the instruction that a
   `Missing` landing-page-evidence value is itself evidence of misalignment
   and should pull the score down rather than being scored neutrally.
3. An explicit instruction not to fabricate landing page content for
   sections marked missing.
4. Recommendation rules: ban on generic CRO advice not tied to a specific
   identified mismatch, mandatory evidence citation, and impact-based
   ordering.
5. Tone: "experienced, plain-spoken CRO consultant," explicitly not
   "generic AI marketing assistant" — this is steering away from hedge-y,
   listicle-style LLM output toward something that reads like a real
   audit.
6. An instruction *not* to compute the overall score — that's handled
   server-side (see `architecture.md`).

**User content** is a single message with:
- A header block: the landing URL, which sections were/weren't found, the
  full normalized landing summary, and the ad copy (or a note that none was
  provided).
- If ad images were uploaded, each is attached as an `input_image` content
  part (data URL), preceded by a short text note telling the model to treat
  the visible headline/subtext/offer/CTA in the image as part of the
  advertisement.
- If neither ad copy nor images were provided, an explicit instruction not
  to fabricate ad content and to flag the limitation in the summary.

## Output schema (`ai/schemas/analysis.ts`)

`aiAnalysisSchema` (Zod) is the literal contract the model is constrained
to via `zodTextFormat`. Every `scoreDimensionSchema` entry requires `score`
(0-100), `reasoning`, `adEvidence`, and `landingEvidence` — there is no way
for the model to return a bare number with no justification, because the
schema doesn't allow it.

`mismatchSchema` and `recommendationSchema` both require quoted (or
"Missing") evidence from both sides plus a severity/impact rating, for the
same reason: the schema itself enforces "never assign without evidence"
rather than relying on the model to remember a prose instruction.

`overallMatchScore` is deliberately **excluded** from what the model
returns. It's added afterward by `computeOverallMatchScore()`.

## Score weighting (`scoring.ts`)

| Dimension           | Weight | Rationale                                                                 |
|---------------------|-------:|----------------------------------------------------------------------------|
| Messaging match      | 0.25   | The most common reason an ad "lies" to the click — the core promise differs. |
| Offer match           | 0.20   | A changed offer (price, bundle, terms) is a direct trust break.             |
| CTA continuity        | 0.15   | The action promised should be the action available.                         |
| Above-the-fold cont.  | 0.15   | First impression continuity — does the visitor recognize they landed right? |
| Persona match         | 0.15   | Audience framing mismatches are real but often more forgiving than the above. |
| Trust & proof         | 0.10   | Frequently compensated for elsewhere on the page even if thin near the fold. |

These weights are a documented, reviewable starting point, not a derived
constant — if usage shows a different weighting better matches how teams
actually prioritize fixes, update `SCORE_WEIGHTS` and this table together.

## Score bands

| Range   | Label                |
|---------|----------------------|
| 90–100  | Exceptional alignment |
| 80–89   | Strong alignment      |
| 70–79   | Good alignment        |
| 60–69   | Fair alignment        |
| 40–59   | Weak alignment        |
| <40     | Poor alignment        |

Implemented once in `getScoreBand()` and reused by both the system prompt
text and the UI, so the prompt's stated bands and the UI's displayed bands
can never drift apart.

## Streaming contract

`streamAnalysis()` returns `{ textStream, final }`. `textStream` yields raw
`response.output_text.delta` chunks — useful only as a "the model is still
writing" signal, never parsed as partial JSON. `final` resolves once the
Responses API stream completes, by calling `.finalResponse()` and validating
`output_parsed` against `aiAnalysisSchema` again before it's trusted.

## Known prompt-engineering tradeoffs

- The model is given the *full* normalized landing page text per section, up
  to a ~1.2-1.5K-character clamp per section (`clampText`), to keep token
  usage bounded on very long pages. Extremely long FAQ or feature sections
  on large pages may be truncated; the truncation marker (`…`) is preserved
  in the text so the model doesn't mistake a clamp for genuinely short
  content.
- CTA extraction is button/link-text pattern matching (`get started`,
  `book a demo`, etc.) rather than visual/positional analysis, so a CTA
  that's icon-only or uses unusual phrasing may be missed — it would then
  correctly show as "Missing" in the CTA continuity dimension, which is an
  acceptable failure mode (false negative on the page surfaces as a real
  mismatch flag) rather than a silent one.
