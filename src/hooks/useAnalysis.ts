"use client";

import { useCallback, useRef, useState } from "react";
import type { FitReport } from "@/ai/schemas/analysis";

export interface AdImageDraft {
  dataUrl: string;
  name: string;
}

export type AnalysisPhase =
  | "idle"
  | "scraping"
  | "analyzing"
  | "streaming"
  | "done"
  | "error";

interface AnalyzeStreamEvent {
  type: "status" | "delta" | "result" | "error";
  message?: string;
  text?: string;
  report?: FitReport;
}

export function useAnalysis() {
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [streamedChars, setStreamedChars] = useState(0);
  const [report, setReport] = useState<FitReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setPhase("idle");
    setStatusMessage("");
    setStreamedChars(0);
    setReport(null);
    setError(null);
  }, []);

  const run = useCallback(
    async (input: {
      landingUrl: string;
      adCopy: string;
      adImages: AdImageDraft[];
    }) => {
      setPhase("scraping");
      setError(null);
      setReport(null);
      setStreamedChars(0);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            landingUrl: input.landingUrl,
            adCopy: input.adCopy,
            adImages: input.adImages.map((img) => ({
              dataUrl: img.dataUrl,
              name: img.name,
            })),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`Analysis failed (${res.status}). Please try again.`);
        }

        if (!res.body) throw new Error("No response stream from server.");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.trim()) continue;
            let event: AnalyzeStreamEvent;
            try {
              event = JSON.parse(line);
            } catch {
              continue;
            }

            if (event.type === "status" && event.message) {
              setStatusMessage(event.message);
              setPhase((prev) =>
                prev === "scraping" ? "scraping" : "analyzing",
              );
            } else if (event.type === "delta") {
              setPhase("streaming");
              setStreamedChars((n) => n + (event.text?.length ?? 0));
            } else if (event.type === "result" && event.report) {
              setReport(event.report);
              setPhase("done");
            } else if (event.type === "error") {
              setError(event.message ?? "Something went wrong.");
              setPhase("error");
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Something went wrong.");
        setPhase("error");
      } finally {
        abortRef.current = null;
      }
    },
    [],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return {
    phase,
    statusMessage,
    streamedChars,
    report,
    error,
    run,
    reset,
    cancel,
  };
}
