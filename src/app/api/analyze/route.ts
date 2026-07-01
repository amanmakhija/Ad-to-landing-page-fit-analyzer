import { NextRequest } from "next/server";
import { analyzeRequestSchema, type FitReport } from "@/ai/schemas/analysis";
import { fetchLandingPageHtml, ScrapeError } from "@/scraper/fetchPage";
import { extractLandingPageSections, getMissingSections } from "@/scraper/extract";
import { buildAnalysisContext } from "@/ai/services/contextBuilder";
import { streamAnalysis } from "@/ai/services/openaiClient";
import { computeOverallMatchScore } from "@/ai/services/scoring";

export const runtime = "nodejs";
export const maxDuration = 60;

type StreamEvent =
  | { type: "status"; message: string }
  | { type: "delta"; text: string }
  | { type: "result"; report: FitReport }
  | { type: "error"; message: string };

function sseLine(event: StreamEvent): string {
  return JSON.stringify(event) + "\n";
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsedRequest = analyzeRequestSchema.safeParse(body);

  if (!parsedRequest.success) {
    return new Response(
      sseLine({
        type: "error",
        message: parsedRequest.error.issues[0]?.message ?? "Invalid request.",
      }),
      { status: 400, headers: { "Content-Type": "application/x-ndjson" } }
    );
  }

  const { landingUrl, adCopy, adImages } = parsedRequest.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => controller.enqueue(encoder.encode(sseLine(event)));

      try {
        send({ type: "status", message: "Fetching landing page…" });
        const html = await fetchLandingPageHtml(landingUrl);

        send({ type: "status", message: "Extracting page sections…" });
        const sections = extractLandingPageSections(html);
        const missingSections = getMissingSections(sections);

        const context = buildAnalysisContext({
          landingUrl,
          sections,
          adCopy,
          adImages,
        });

        send({ type: "status", message: "Comparing advertisement against landing page…" });
        const { textStream, final } = streamAnalysis(context);

        for await (const chunk of textStream) {
          send({ type: "delta", text: chunk });
        }

        const analysis = await final;
        const overallMatchScore = computeOverallMatchScore(analysis.scores);

        const report: FitReport = {
          ...analysis,
          overallMatchScore,
          meta: {
            landingUrl,
            landingPageTitle: sections.title,
            missingSections,
            analyzedAt: new Date().toISOString(),
          },
        };

        send({ type: "result", report });
      } catch (err) {
        if (err instanceof ScrapeError) {
          send({ type: "error", message: err.message });
        } else if (err instanceof Error) {
          send({ type: "error", message: err.message });
        } else {
          send({ type: "error", message: "Something went wrong during analysis." });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
