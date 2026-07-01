"use client";

import { InputPanel } from "@/components/inputs/InputPanel";
import { ResultsPanel } from "@/components/analysis/ResultsPanel";
import { useAnalysis } from "@/hooks/useAnalysis";

export default function Home() {
  const { phase, statusMessage, streamedChars, report, error, run } = useAnalysis();

  return (
    <main className="flex h-screen flex-1 flex-col md:flex-row">
      <div className="overflow-y-auto md:h-full">
        <InputPanel phase={phase} statusMessage={statusMessage} onAnalyze={run} />
      </div>
      <section className="flex-1 overflow-y-auto bg-background">
        <ResultsPanel
          phase={phase}
          statusMessage={statusMessage}
          streamedChars={streamedChars}
          report={report}
          error={error}
        />
      </section>
    </main>
  );
}
