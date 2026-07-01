import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { DiffMeter } from "./DiffMeter";
import type { AiAnalysis } from "@/ai/schemas/analysis";

const DIMENSION_LABEL: Record<keyof AiAnalysis["scores"], string> = {
  messaging: "Messaging match",
  persona: "Persona match",
  offer: "Offer match",
  trust: "Trust & proof alignment",
  cta: "CTA continuity",
  aboveTheFold: "Above-the-fold continuity",
};

const ORDER: (keyof AiAnalysis["scores"])[] = [
  "messaging",
  "offer",
  "cta",
  "aboveTheFold",
  "persona",
  "trust",
];

export function ScoreBreakdown({ scores }: { scores: AiAnalysis["scores"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Score breakdown</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border-hair py-0">
        {ORDER.map((key) => (
          <DiffMeter
            key={key}
            label={DIMENSION_LABEL[key]}
            score={scores[key].score}
            adEvidence={scores[key].adEvidence}
            landingEvidence={scores[key].landingEvidence}
            reasoning={scores[key].reasoning}
          />
        ))}
      </CardContent>
    </Card>
  );
}
