import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Mismatch } from "@/ai/schemas/analysis";

const SEVERITY_VARIANT = {
  high: "high",
  medium: "medium",
  low: "low",
} as const;

export function MismatchesList({ mismatches }: { mismatches: Mismatch[] }) {
  if (mismatches.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mismatches</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {mismatches.map((m, i) => (
          <div
            key={i}
            className="flex flex-col gap-1.5 border-b border-border-hair pb-4 last:border-0 last:pb-0"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-medium text-foreground">{m.title}</h4>
              <Badge variant={SEVERITY_VARIANT[m.severity]}>{m.severity}</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              {m.explanation}
            </p>
            <div className="mt-1 grid grid-cols-1 gap-1.5 rounded-md border border-border-hair bg-surface px-2.5 py-2 text-[11px] sm:grid-cols-2">
              <div>
                <span className="font-mono-tabular text-muted-2">AD</span>{" "}
                <span className="text-muted">&ldquo;{m.adEvidence}&rdquo;</span>
              </div>
              <div>
                <span className="font-mono-tabular text-muted-2">PAGE</span>{" "}
                <span className="text-muted">
                  {m.landingEvidence.trim().toLowerCase() === "missing"
                    ? "Not detected in the analyzed landing page content."
                    : `"${m.landingEvidence}"`}
                </span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
