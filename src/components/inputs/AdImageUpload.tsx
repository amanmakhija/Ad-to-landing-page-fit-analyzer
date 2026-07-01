"use client";

import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/utils/cn";
import type { AdImageDraft } from "@/hooks/useAnalysis";

interface AdImageUploadProps {
  images: AdImageDraft[];
  onAdd: (files: FileList | File[]) => void;
  onRemove: (index: number) => void;
  error: string | null;
  maxImages: number;
  disabled?: boolean;
}

export function AdImageUpload({
  images,
  onAdd,
  onRemove,
  error,
  maxImages,
  disabled,
}: AdImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const atLimit = images.length >= maxImages;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="ad-images">Ad images</Label>
        <span className="font-mono-tabular text-[11px] text-muted-2">
          {images.length}/{maxImages}
        </span>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled && e.dataTransfer.files.length) onAdd(e.dataTransfer.files);
        }}
        onClick={() => !disabled && !atLimit && inputRef.current?.click()}
        className={cn(
          "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border-hair bg-surface px-3 py-4 text-center transition-colors hover:border-accent/60",
          (atLimit || disabled) && "pointer-events-none opacity-50"
        )}
      >
        <ImagePlus className="size-4 text-muted" />
        <p className="text-xs text-muted">
          Drop screenshots here, or <span className="text-accent">browse</span>
        </p>
        <input
          ref={inputRef}
          id="ad-images"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onAdd(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error && <p className="text-xs text-score-poor">{error}</p>}

      {images.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {images.map((img, i) => (
            <div
              key={`${img.name}-${i}`}
              className="group relative aspect-square overflow-hidden rounded-md border border-border-hair bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(i);
                }}
                className="absolute right-1 top-1 rounded bg-black/70 p-0.5 opacity-0 transition-opacity group-hover:opacity-100"
                aria-label={`Remove ${img.name}`}
              >
                <X className="size-3 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
