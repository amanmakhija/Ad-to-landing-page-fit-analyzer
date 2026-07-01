import { CheckCircle2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function StrengthsList({ strengths }: { strengths: string[] }) {
  if (strengths.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Strengths</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2.5">
          {strengths.map((s, i) => (
            <li key={i} className="flex gap-2 text-xs leading-relaxed text-foreground/90">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-score-excellent" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
