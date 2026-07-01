# Helium — Ad-to-Landing Page Fit Analyzer

Paste an advertisement (copy and/or up to 4 screenshots) and a landing page URL.
Helium scrapes the live landing page, compares it against the ad with an LLM, and
streams back an evidence-grounded **fit report**: where the ad's promise is
reinforced on the page, and where it breaks down.

This is a **comparison engine, not an ad grader** — every score and recommendation
is about the relationship between the two artifacts, never about either one in
isolation.

## Stack

- Next.js 15 (App Router) + React 19, TypeScript (strict)
- Tailwind CSS v4 + shadcn/ui-style primitives
- [cheerio](https://github.com/cheeriojs/cheerio) for landing page scraping
- [Zod](https://zod.dev) for the AI output contract
- OpenAI **Responses API** with structured outputs, streamed to the client
- No auth, no database — fully stateless, single request/response per analysis

## Getting started

```bash
npm install
cp .env.example .env.local   # add your OPENAI_API_KEY
npm run dev
```

Open http://localhost:3000.

> **Note on this build:** the sandbox this project was generated in has a
> restricted network allowlist that blocks `fonts.googleapis.com`, so
> `next build` couldn't fetch Geist during verification here. `npx tsc --noEmit`
> and `npm run lint` both pass, and a full build was verified successfully with
> Geist temporarily swapped for system fonts. In a normal environment (local
> dev, Vercel, CI with open network) `next/font/google` self-hosts Geist at
> build time automatically — no action needed.

## How it works

1. **Input** — landing page URL (required), ad copy (optional), up to 4 ad
   screenshots (optional). At least one of ad copy or an ad image is needed
   for a meaningful comparison.
2. **Scrape** (`src/scraper`) — the landing page is fetched server-side and
   parsed with cheerio into normalized sections: Hero, CTA, Features, Pricing,
   Trust Signals, Testimonials, FAQ, Navigation, Footer. Missing sections are
   tracked explicitly rather than silently dropped.
3. **Context + prompt** (`src/ai/services`) — the scraped sections and the ad
   are assembled into a single comparison context, then turned into a system
   prompt + user input for the OpenAI Responses API. See
   [`docs/llm-design.md`](docs/llm-design.md) for the full prompt design and
   scoring rules.
4. **Analysis** — the model returns six per-dimension scores (messaging,
   persona, offer, trust, CTA, above-the-fold), each backed by quoted
   evidence from both the ad and the page, plus strengths, mismatches, and
   prioritized recommendations. The **overall match score is computed
   deterministically server-side** from the six dimension scores — the model
   never gets to set it directly, so the headline number can't drift from the
   underlying math.
5. **Streaming** — the API route streams newline-delimited JSON events
   (`status`, `delta`, `result`, `error`) so the UI can show live progress
   while the model is generating, then renders the final validated report.

See [`docs/architecture.md`](docs/architecture.md) for the full data flow and
folder structure.

## Folder structure

```
src/
  app/
    api/analyze/route.ts   # streaming POST endpoint
    page.tsx                # main UI
  ai/
    schemas/                # Zod contract for the AI output + API request
    services/                # context builder, prompt builder, OpenAI client, scoring
  scraper/                  # fetch + cheerio extraction + text normalization
  components/
    inputs/                 # URL field, ad copy field, image upload
    analysis/                # score breakdown, strengths, mismatches, recommendations
    ui/                      # shadcn-style primitives (button, card, input, ...)
  hooks/                     # useAnalysis (streaming client), useAdImages
  utils/                     # cn() classname helper
docs/
  architecture.md
  llm-design.md
```

## Scripts

```bash
npm run dev      # local dev server
npm run build    # production build
npm run lint     # eslint
npx tsc --noEmit # type-check
npm run test     # fast unit tests (no API calls, no network)
npm run eval     # eval suite against the real model (needs OPENAI_API_KEY)
```

## Evals

`npm run eval` runs three fixed ad/landing-page pairs (`evals/cases.ts`) through
the real pipeline — actual scraping, actual model call, no mocking — and checks:

- the overall score lands in the expected band (e.g. a blatant trust-claim
  mismatch should score poor/weak, not accidentally land as "fair")
- specific dimensions land at/above or at/below an expected band
- a dimension that should be unsupported on the landing page actually comes
  back with `landingEvidence: "Missing"`, not a hallucinated match
- a lightweight voice check flags banned filler phrases and the repeated
  "The ad X. The landing page Y." template across reasoning fields, so a
  prompt edit that regresses toward generic AI-report voice shows up in the
  eval output instead of only being caught by manually reading a report

This isn't a large eval set and it isn't trying to be — it's three cases
picked to catch the failure modes that actually happened during development
(scores drifting from evidence, trust claims going unchecked, voice
regressing to boilerplate). Each one calls the real API, so this is closer to
an integration smoke test than a broad regression suite, and it costs real
tokens to run — that's a deliberate tradeoff for a few-day project over
building out a mocked eval framework.

## How ad images are processed

Images are sent to the model directly — there's no local OCR or
pre-extraction step. The client converts an uploaded image to a base64 data
URL (`useAdImages.ts`), the server passes it straight through as an
`input_image` content part alongside the text context (`promptBuilder.ts`),
and the vision-capable model reads the headline, offer, and CTA off the
screenshot in the same reasoning pass where it compares against the landing
page. This keeps the pipeline simple, but it does mean image quality/legibility
directly affects analysis quality — a blurry or low-contrast screenshot is
handed to the model as-is.

## What I'd build next

The brief calls out clustering multiple ads by angle and suggesting tailored
landing sections per cluster as a bonus. I left it out — the current input
model is one ad against one page, and clustering only makes sense once you're
comparing several ads at once, which is a different UX (multi-ad input, an
angle taxonomy, a way to show "cluster A wants section X, cluster B wants
section Y") rather than an incremental add to this screen. If I kept
building, I'd add multi-ad upload first, then a clustering pass that groups
ads by their core promise (via embeddings or a classification prompt) before
running the per-ad comparison, so the recommendations step could say "these
three ads share an angle — here's the one landing section that would serve
all of them."

Other things on the list: a persisted history (Supabase) so a report survives
a refresh, and expanding the eval set past the three cases here — particularly
one that exercises the image-upload path end to end.

## Testing

Two separate layers, deliberately not merged into one:

- **`npm run test`** (vitest) — fast, free, deterministic. Covers the pure
  logic that has nothing to do with the model: `computeOverallMatchScore`'s
  weighting math, `getScoreBand`'s boundaries, the scraper's section
  extraction against fixture HTML, and the SSRF guard's IP-range blocking.
  No network calls, safe to run on every save or in CI on every PR.
- **`npm run eval`** (see above) — slow, costs tokens, calls the real model.
  Tests the thing vitest can't: whether the *prompt* still produces
  well-grounded, correctly-banded output.

## Security: SSRF protection on the scraper

`/api/analyze` accepts a `landingUrl` from the client and fetches it
server-side — which means, without a check, someone could point it at
`http://localhost:PORT`, an internal service on the deployment's network, or
a cloud metadata endpoint (`169.254.169.254`) and use this route as a proxy
into infrastructure that should never be reachable from client input.

`src/scraper/ssrfGuard.ts` resolves the hostname and blocks private, loopback,
link-local, and reserved IP ranges (IPv4 and IPv6) before the fetch happens,
and `fetchPage.ts` re-validates on every redirect hop rather than only the
original URL, since an attacker-controlled redirect could otherwise bypass a
check done once at the start. This is a meaningful baseline, not a complete
defense — see the comment at the top of `ssrfGuard.ts` for the DNS-rebinding
edge case it doesn't close and what a production deployment would want
instead (an egress proxy or network-level allowlist).

## Known limitations

- Scraping is heuristic (selector + keyword based). Highly unconventional
  page structures, JS-rendered-only content, or pages behind bot protection
  may yield incomplete sections — these show up explicitly as "Missing" in
  the report rather than being guessed at.
- No persistence: refreshing the page clears the report. This is intentional
  per the brief (no auth, no persistence).
- Image input requires a vision-capable model behind `OPENAI_MODEL`.