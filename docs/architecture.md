# Architecture

## Request flow

```
┌──────────────┐    POST /api/analyze (JSON)    ┌────────────────────┐
│  page.tsx     │ ──────────────────────────────▶│ route.ts (handler) │
│  InputPanel   │                                 └─────────┬──────────┘
└──────┬───────┘                                            │
       │ NDJSON stream                                      ▼
       │ {status|delta|result|error}              fetchLandingPageHtml()
       ▼                                                      │
┌──────────────┐                                              ▼
│ useAnalysis   │                              extractLandingPageSections()
│ (hook)        │                                              │
└──────┬───────┘                                              ▼
       │                                          buildAnalysisContext()
       ▼                                                      │
┌──────────────┐                                              ▼
│ ResultsPanel  │                                     buildUserContent()
│ (components)  │                                  + SYSTEM_INSTRUCTIONS
└──────────────┘                                              │
                                                              ▼
                                              openai.responses.stream()
                                          (structured output via Zod schema)
                                                              │
                                                              ▼
                                              computeOverallMatchScore()
                                              (server-side, deterministic)
                                                              │
                                                              ▼
                                              fitReportSchema-shaped result
```

## Why NDJSON streaming instead of Server-Sent Events

The Responses API stream emits raw JSON text deltas as the model writes the
structured output. We forward those deltas immediately so the UI can show
real-time progress ("Comparing advertisement against landing page…", a
streamed-character counter), without trying to incrementally parse partial
JSON on the client. The deltas are decorative progress signal only — the
client never trusts partial JSON. Once the stream completes, the route emits
a single `result` event containing the fully validated `FitReport`, and that
is the only event the UI renders into the report.

This was chosen over Server-Sent Events because the body is a plain
`ReadableStream` of newline-delimited JSON objects, which is trivial to parse
incrementally on the client with no extra library, and works the same way
behind most proxies without special `Content-Type` handling beyond
`application/x-ndjson`.

## Why the overall score is computed server-side

The brief requires the overall match score to be *calculated from* the six
comparison dimensions, not asserted independently by the model. Trusting the
model to both produce the dimension scores **and** correctly average them
invites drift (the headline number disagreeing with the breakdown a user can
see right below it). `computeOverallMatchScore()` in
`src/ai/services/scoring.ts` is a small, pure, weighted-average function —
see [`docs/llm-design.md`](./llm-design.md) for the weighting rationale. The
model's JSON schema (`aiAnalysisSchema`) intentionally does not include an
`overallMatchScore` field at all, so there's no value for it to disagree
with.

## Scraping strategy (`src/scraper`)

`fetchPage.ts` does a plain server-side `fetch` of the landing page with a
realistic User-Agent, a 12s timeout, and a 3MB size cap — no headless
browser. This means pages that render their primary content entirely via
client-side JavaScript (rare for marketing/landing pages, but possible) may
extract thin. That's a deliberate scope tradeoff: a full headless browser
adds significant infra weight for a tool meant to be lightweight and
stateless.

`extract.ts` uses cheerio with a layered heuristic per section:
1. Try specific selectors / ARIA roles first (`nav`, `footer`, `h1`).
2. Fall back to heading-keyword matching (e.g. a heading containing "pricing"
   or "FAQ"), pulling the heading's containing block as context.
3. Fall back further to scanning body text blocks for keyword density
   (e.g. dollar signs and "/mo" for pricing, "★" and "testimonial" for
   social proof).

Anything not found by any pass is recorded as missing and explicitly marked
`[Missing — not found on the landing page]` in the context handed to the
model — see `getMissingSections()` — rather than silently omitted, since an
absent trust section is itself a meaningful signal for the comparison.

## State and persistence

There is no database and no auth. All state lives in React component state
for the duration of one browser tab session (`useAnalysis`, `useAdImages`).
Refreshing the page discards the current report. This matches the brief's
"no persistence" requirement and keeps the API route fully stateless —
every request is self-contained.

## Component layout

- `components/inputs/*` — the left rail: URL field, ad copy textarea, image
  upload with drag-and-drop and previews (max 4, 5MB each).
- `components/analysis/*` — the right panel: `OverallScore` (headline number
  + band), `ScoreBreakdown` (six `DiffMeter` rows — see below), 
  `StrengthsList`, `MismatchesList`, `RecommendationsList`.
- `components/ui/*` — small shadcn/ui-style primitives (button, card, input,
  textarea, label, separator, badge) built directly on Radix primitives and
  `class-variance-authority`, matching the project's existing
  shadcn-without-the-CLI convention.

### The diff meter

`DiffMeter` is the report's signature visual element: a single bar per
comparison dimension that fills to the dimension's score and is paired with
the exact ad-evidence / landing-evidence quotes underneath it. It exists to
make the report's core claim — "this is about the relationship between two
things, not a grade on either one" — visible at a glance, rather than reading
like a generic single-entity score card.
