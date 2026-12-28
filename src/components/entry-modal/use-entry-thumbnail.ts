import { useState } from "react";

import type { CurioEntry, ThumbnailOrigin } from "../types";
import { getEntryPlaceholderImage } from "@/lib/ui/entry-placeholders";

export type EntryThumbnail = {
  url: string;
  isPlaceholder: boolean;
  markFailed: () => void;
  replace: (url: string) => void;
};

type ThumbnailState = {
  source: { id: string; url: string | null; origin: ThumbnailOrigin | null };
  url: string | null;
  origin: ThumbnailOrigin | null;
  hasFailed: boolean;
};

function createThumbnailState(entry: CurioEntry): ThumbnailState {
  const url = entry.thumbnailUrl;
  const origin = entry.thumbnailOrigin ?? null;
  return { source: { id: entry.id, url, origin }, url, origin, hasFailed: false };
}

/** Tracks the image to display: the stored one, a fresh upload, or the bundled placeholder. */
export function useEntryThumbnail(entry: CurioEntry): EntryThumbnail {
  const [state, setState] = useState(() => createThumbnailState(entry));

  // Adopt a refreshed entry before rendering children, not in a post-render effect.
  if (
    state.source.id !== entry.id ||
    state.source.url !== entry.thumbnailUrl ||
    state.source.origin !== (entry.thumbnailOrigin ?? null)
  ) {
    setState(createThumbnailState(entry));
  }

  const storedUrl = state.origin === "placeholder" || state.hasFailed ? null : state.url;

  return {
    url: storedUrl || getEntryPlaceholderImage(entry.id),
    isPlaceholder: !storedUrl,
    markFailed: () => setState((current) => ({ ...current, hasFailed: true })),
    replace: (url) =>
      setState((current) => ({ ...current, url, origin: "manual", hasFailed: false })),
  };
}
