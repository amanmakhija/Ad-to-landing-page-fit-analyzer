"use client";

import { useCallback, useState } from "react";
import type { AdImageDraft } from "./useAnalysis";

const MAX_IMAGES = 4;
const MAX_FILE_BYTES = 5_000_000;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function useAdImages() {
  const [images, setImages] = useState<AdImageDraft[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setImageError(null);
      const incoming = Array.from(files).filter((f) => f.type.startsWith("image/"));

      if (incoming.some((f) => f.size > MAX_FILE_BYTES)) {
        setImageError("Each image must be under 5MB.");
        return;
      }

      const room = MAX_IMAGES - images.length;
      if (room <= 0) {
        setImageError(`You can upload up to ${MAX_IMAGES} ad images.`);
        return;
      }
      const toAdd = incoming.slice(0, room);
      if (incoming.length > room) {
        setImageError(`Only ${MAX_IMAGES} ad images are supported — added the first ${room}.`);
      }

      const drafts = await Promise.all(
        toAdd.map(async (file) => ({ dataUrl: await fileToDataUrl(file), name: file.name }))
      );
      setImages((prev) => [...prev, ...drafts]);
    },
    [images.length]
  );

  const removeImage = useCallback((index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearImages = useCallback(() => {
    setImages([]);
    setImageError(null);
  }, []);

  return { images, addFiles, removeImage, clearImages, imageError, maxImages: MAX_IMAGES };
}
