import { getScoreBand, SCORE_BAND_COLOR_VAR, SCORE_BAND_LABEL } from "@/ai/services/scoring";

export function OverallScore({ score }: { score: number }) {
  const band = getScoreBand(score);
  const color = SCORE_BAND_COLOR_VAR[band];

  return (
    <div className="flex items-center gap-5 rounded-md border border-border-hair bg-surface-2/60 p-5">
      <div
        className="relative flex size-20 shrink-0 items-center justify-center rounded-full border-2"
        style={{ borderColor: color }}
      >
        <span className="font-mono-tabular text-2xl font-semibold" style={{ color }}>
          {score}
        </span>
      </div>
      <div>
        <p className="text-[11px] uppercase tracking-wide text-muted-2">Overall match score</p>
        <p className="text-base font-medium" style={{ color }}>
          {SCORE_BAND_LABEL[band]}
        </p>
        <p className="mt-1 text-xs text-muted">
          Weighted across messaging, offer, CTA, above-the-fold, persona, and trust.
        </p>
      </div>
    </div>
  );
}
