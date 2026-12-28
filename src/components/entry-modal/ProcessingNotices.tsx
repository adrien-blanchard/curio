import { AlertTriangle } from "lucide-react";

import { getSafeProcessingErrorMessage, useProcessingDelay } from "../processing-state";
import type { CurioEntry } from "../types";

export default function ProcessingNotices({ entry }: { entry: CurioEntry }) {
  const isDelayed = useProcessingDelay(entry);
  const errorMessage = getSafeProcessingErrorMessage(entry);

  return (
    <>
      {isDelayed ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900 ring-1 ring-inset ring-amber-200"
        >
          <AlertTriangle aria-hidden="true" size={16} />
          Taking longer than usual
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm font-bold leading-relaxed text-red-800 ring-1 ring-inset ring-red-200"
        >
          {errorMessage}
        </p>
      ) : null}
    </>
  );
}
