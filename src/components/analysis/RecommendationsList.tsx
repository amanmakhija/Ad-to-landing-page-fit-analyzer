import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Recommendation } from "@/ai/schemas/analysis";

const IMPACT_VARIANT = { High: "high", Medium: "medium", Low: "low" } as const;

export function RecommendationsList({
  recommendations,
}: {
  recommendations: Recommendation[];
}) {
  if (recommendations.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recommendations</CardTitle>
        <CardDescription>
          Ordered by business impact, highest priority first.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {recommendations.map((r, i) => (
          <div
            key={i}
            className="flex flex-col gap-1.5 border-b border-border-hair pb-4 last:border-0 last:pb-0"
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-xs font-medium text-foreground">
                <span className="font-mono-tabular text-muted-2">
                  {String(i + 1).padStart(2, "0")}
                </span>{" "}
                {r.title}
              </h4>
              <div className="flex shrink-0 gap-1.5">
                <Badge variant={IMPACT_VARIANT[r.impact]}>
                  {r.impact} impact
                </Badge>
                <Badge variant="default">{r.effort} effort</Badge>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted">{r.reason}</p>
            <div className="mt-1 grid grid-cols-1 gap-1.5 rounded-md border border-border-hair bg-surface px-2.5 py-2 text-[11px] sm:grid-cols-2">
              <div>
                <span className="font-mono-tabular text-muted-2">AD</span>{" "}
                <span className="text-muted">&ldquo;{r.adEvidence}&rdquo;</span>
              </div>
              <div>
                <span className="font-mono-tabular text-muted-2">PAGE</span>{" "}
                <span className="text-muted">
                  {r.landingEvidence.trim().toLowerCase() === "missing"
                    ? "Not detected in the analyzed landing page content."
                    : `"${r.landingEvidence}"`}
                </span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
