"use client";

import { useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AdImageUpload } from "./AdImageUpload";
import { useAdImages } from "@/hooks/useAdImages";
import type { AnalysisPhase } from "@/hooks/useAnalysis";

interface InputPanelProps {
  phase: AnalysisPhase;
  statusMessage: string;
  onAnalyze: (input: {
    landingUrl: string;
    adCopy: string;
    adImages: { dataUrl: string; name: string }[];
  }) => void;
}

const isUrlValid = (value: string) => {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

export function InputPanel({
  phase,
  statusMessage,
  onAnalyze,
}: InputPanelProps) {
  const [landingUrl, setLandingUrl] = useState("");
  const [adCopy, setAdCopy] = useState("");
  const { images, addFiles, removeImage, clearImages, imageError, maxImages } =
    useAdImages();

  const isBusy =
    phase === "scraping" || phase === "analyzing" || phase === "streaming";
  const urlTouchedInvalid = landingUrl.length > 0 && !isUrlValid(landingUrl);
  const hasAdContent = adCopy.trim().length > 0 || images.length > 0;
  const canSubmit = useMemo(
    () => isUrlValid(landingUrl) && hasAdContent && !isBusy,
    [landingUrl, hasAdContent, isBusy],
  );

  return (
    <aside className="flex h-full w-full flex-col gap-6 border-border-hair p-5 md:w-[380px] md:shrink-0 md:border-r">
      <div>
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-md bg-accent/15">
            <Sparkles className="size-3.5 text-accent" />
          </div>
          <h1 className="text-sm font-semibold tracking-tight">
            Helium Fit Analyzer
          </h1>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Compare an advertisement against the landing page it sends traffic to,
          and surface where the promise breaks down.
        </p>
      </div>

      <Separator />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="landing-url">Landing page URL</Label>
        <Input
          id="landing-url"
          inputMode="url"
          placeholder="https://example.com/landing"
          value={landingUrl}
          onChange={(e) => setLandingUrl(e.target.value)}
          disabled={isBusy}
          aria-invalid={urlTouchedInvalid}
        />
        {urlTouchedInvalid && (
          <p className="text-xs text-score-poor">
            Enter a full URL, including https://
          </p>
        )}
        <p className="text-[11px] text-muted-2">
          Required. We&apos;ll scrape this page live.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ad-copy">Ad copy</Label>
        <Textarea
          id="ad-copy"
          placeholder="Paste the advertisement headline, body copy, and CTA text…"
          value={adCopy}
          onChange={(e) => setAdCopy(e.target.value)}
          disabled={isBusy}
          rows={6}
        />
        <p className="text-[11px] text-muted-2">
          Optional if you upload ad screenshots instead — you need at least one.
        </p>
      </div>

      <AdImageUpload
        images={images}
        onAdd={addFiles}
        onRemove={removeImage}
        error={imageError}
        maxImages={maxImages}
        disabled={isBusy}
      />

      <div className="mt-auto flex flex-col gap-2">
        {isBusy && (
          <p className="flex items-center gap-2 text-xs text-muted">
            <Loader2 className="size-3.5 animate-spin text-accent" />
            {statusMessage || "Working…"}
          </p>
        )}
        {!isBusy && isUrlValid(landingUrl) && !hasAdContent && (
          <p className="text-xs text-muted-2">
            Add ad copy or an ad image to compare against the landing page.
          </p>
        )}
        <Button
          size="lg"
          disabled={!canSubmit}
          onClick={() => onAnalyze({ landingUrl, adCopy, adImages: images })}
        >
          {isBusy ? "Analyzing…" : "Analyze fit"}
        </Button>
        {(adCopy || images.length > 0) && !isBusy && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setAdCopy("");
              clearImages();
            }}
          >
            Clear ad inputs
          </Button>
        )}
      </div>
    </aside>
  );
}
