import { getScoreBand, SCORE_BAND_COLOR_VAR } from "@/ai/services/scoring";
import { cn } from "@/utils/cn";

interface DiffMeterProps {
  label: string;
  score: number;
  adEvidence: string;
  landingEvidence: string;
  reasoning: string;
}

const isMissing = (text: string) => text.trim().toLowerCase() === "missing";

export function DiffMeter({
  label,
  score,
  adEvidence,
  landingEvidence,
  reasoning,
}: DiffMeterProps) {
  const band = getScoreBand(score);
  const color = SCORE_BAND_COLOR_VAR[band];
  const landingMissing = isMissing(landingEvidence);

  return (
    <div className="flex flex-col gap-2 py-3">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <span
          className="font-mono-tabular text-sm font-semibold"
          style={{ color }}
        >
          {score}
        </span>
      </div>

      {/* The signature diff trace: ad-claim bar + landing-reinforcement bar meeting at the score */}
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface">
        <div
          className="absolute inset-y-0 left-0 rounded-full opacity-90"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
        <div
          className="absolute inset-y-0 left-0 w-px bg-background/60"
          style={{ left: `${score}%` }}
        />
      </div>

      <div className="grid grid-cols-1 gap-1.5 rounded-md border border-border-hair bg-surface px-2.5 py-2 text-[11px] leading-snug sm:grid-cols-2">
        <div>
          <span className="font-mono-tabular text-muted-2">AD</span>{" "}
          <span className="text-muted">&ldquo;{adEvidence}&rdquo;</span>
        </div>
        <div>
          <span className="font-mono-tabular text-muted-2">PAGE</span>{" "}
          <span
            className={cn(
              landingMissing ? "italic text-score-poor/90" : "text-muted",
            )}
          >
            {landingMissing
              ? "Not detected in the analyzed landing page content."
              : `"${landingEvidence}"`}
          </span>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-2">{reasoning}</p>
    </div>
  );
}
