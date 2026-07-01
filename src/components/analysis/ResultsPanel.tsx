"use client";

import { AlertTriangle, FileSearch, Loader2 } from "lucide-react";
import { OverallScore } from "./OverallScore";
import { ScoreBreakdown } from "./ScoreBreakdown";
import { StrengthsList } from "./StrengthsList";
import { MismatchesList } from "./MismatchesList";
import { RecommendationsList } from "./RecommendationsList";
import { Card, CardContent } from "@/components/ui/card";
import type { FitReport } from "@/ai/schemas/analysis";
import type { AnalysisPhase } from "@/hooks/useAnalysis";

interface ResultsPanelProps {
  phase: AnalysisPhase;
  statusMessage: string;
  streamedChars: number;
  report: FitReport | null;
  error: string | null;
}

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-full border border-border-hair bg-surface-2/60">
        <FileSearch className="size-5 text-muted" />
      </div>
      <div>
        <p className="text-sm font-medium text-foreground">No comparison yet</p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
          Add a landing page URL, plus the ad copy or screenshots, then run the analysis to see
          where the promise and the page agree — and where they don&apos;t.
        </p>
      </div>
    </div>
  );
}

function LoadingState({ statusMessage, streamedChars }: { statusMessage: string; streamedChars: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <Loader2 className="size-6 animate-spin text-accent" />
      <p className="text-sm font-medium text-foreground">{statusMessage || "Working…"}</p>
      {streamedChars > 0 && (
        <p className="font-mono-tabular text-[11px] text-muted-2">
          {streamedChars.toLocaleString()} chars streamed
        </p>
      )}
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-full border border-score-poor/40 bg-score-poor/10">
        <AlertTriangle className="size-5 text-score-poor" />
      </div>
      <div>
        <p className="text-sm font-medium text-foreground">Analysis failed</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{message}</p>
      </div>
    </div>
  );
}

export function ResultsPanel({ phase, statusMessage, streamedChars, report, error }: ResultsPanelProps) {
  if (phase === "idle") return <EmptyState />;
  if (phase === "error" && error) return <ErrorState message={error} />;
  if (!report) return <LoadingState statusMessage={statusMessage} streamedChars={streamedChars} />;

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-2">
        <span className="truncate font-mono-tabular">{report.meta.landingUrl}</span>
        <span>{new Date(report.meta.analyzedAt).toLocaleString()}</span>
      </div>

      <OverallScore score={report.overallMatchScore} />

      <Card>
        <CardContent className="text-sm leading-relaxed text-foreground/90">
          {report.summary}
        </CardContent>
      </Card>

      {report.meta.missingSections.length > 0 && (
        <p className="text-[11px] text-muted-2">
          Not found on the landing page: {report.meta.missingSections.join(", ")}
        </p>
      )}

      <ScoreBreakdown scores={report.scores} />
      <StrengthsList strengths={report.strengths} />
      <MismatchesList mismatches={report.mismatches} />
      <RecommendationsList recommendations={report.recommendations} />
    </div>
  );
}
