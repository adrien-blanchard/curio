import { useState } from "react";

import { isEntryProcessing } from "../processing-state";
import type { CurioEntry } from "../types";

type RetryPhase = "idle" | "requested" | "processing";

/**
 * Remembers an accepted retry until the refreshed entry shows its outcome. The entry still reads
 * "failed" right after the request, so its status alone cannot tell a queued retry from a new
 * failure.
 */
export function useQueuedRetry(entry: CurioEntry) {
  const [phase, setPhase] = useState<RetryPhase>("idle");
  const isProcessing = isEntryProcessing(entry);

  if (phase === "requested" && isProcessing) setPhase("processing");
  if (phase === "requested" && entry.status === "ready") setPhase("idle");
  if (phase === "processing" && !isProcessing) setPhase("idle");

  return { isRetryQueued: phase !== "idle", markRetryQueued: () => setPhase("requested") };
}
