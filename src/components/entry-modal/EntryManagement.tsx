import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";

import { deleteEntry, retryEntry, updateEntry, type EntryChanges } from "../entry-requests";
import type { CurioEntry, CurioTag } from "../types";
import EntryContentForm from "./EntryContentForm";
import ProcessingNotices from "./ProcessingNotices";
import ThumbnailUploader from "./ThumbnailUploader";
import type { EntryThumbnail } from "./use-entry-thumbnail";
import type { EntryOperation, RunOperation } from "./use-exclusive-operation";
import { isValidSourceDate } from "@/lib/ui/source-age";

const OPERATION_ANNOUNCEMENTS: Record<EntryOperation, string> = {
  save: "Saving entry changes.",
  retry: "Retrying entry processing.",
  upload: "Uploading and validating the thumbnail.",
  delete: "Deleting the entry.",
};

type EntryManagementProps = {
  id: string;
  entry: CurioEntry;
  allTags: CurioTag[];
  thumbnail: EntryThumbnail;
  activeOperation: EntryOperation | null;
  runOperation: RunOperation;
  isRetryQueued: boolean;
  onRetryQueued: () => void;
  onClose: () => void;
};

/**
 * The editing view of an entry. Its drafts, selected image, and messages live in this subtree, so
 * leaving the view discards them.
 */
export default function EntryManagement({
  id,
  entry,
  allTags,
  thumbnail,
  activeOperation,
  runOperation,
  isRetryQueued,
  onRetryQueued,
  onClose,
}: EntryManagementProps) {
  const router = useRouter();
  const headingId = `${id}-heading`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const canEdit = entry.status === "ready" || entry.status === "failed";
  const isBusy = activeOperation !== null;

  useEffect(() => {
    const focusTimer = window.setTimeout(() => headingRef.current?.focus());
    return () => window.clearTimeout(focusTimer);
  }, []);

  const runWithError = (
    operation: EntryOperation,
    fallbackMessage: string,
    task: () => Promise<void>,
  ) =>
    runOperation(operation, async () => {
      setError(null);
      try {
        await task();
      } catch (taskError: unknown) {
        setError(taskError instanceof Error ? taskError.message : fallbackMessage);
      }
    });

  const handleSave = (changes: EntryChanges) =>
    runWithError("save", "The entry could not be updated.", async () => {
      if (changes.sourcePublishedAt && !isValidSourceDate(changes.sourcePublishedAt)) {
        throw new Error("Choose a valid source date that is not in the future.");
      }
      await updateEntry(entry.id, changes);
      router.refresh();
      onClose();
    });

  const handleRetry = () =>
    runWithError("retry", "This entry could not be retried.", async () => {
      await retryEntry(entry.id);
      onRetryQueued();
      router.refresh();
    });

  const handleDelete = () =>
    runWithError("delete", "The entry could not be deleted.", async () => {
      await deleteEntry(entry.id);
      onClose();
      router.refresh();
    });

  const promptDelete = (isConfirming: boolean) => {
    setError(null);
    setIsConfirmingDelete(isConfirming);
  };

  return (
    <div id={id} role="region" aria-labelledby={headingId} aria-busy={isBusy} className="space-y-5">
      <header>
        <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary">
          Entry settings
        </p>
        <h3
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 text-xl font-extrabold text-[#1B254B] outline-none"
        >
          Manage entry
        </h3>
        <p className="mt-2 text-sm font-medium leading-relaxed text-slate-500">
          Edit the content, replace its image, or manage this entry safely.
        </p>
      </header>

      <ProcessingNotices entry={entry} />

      <p role="status" className="sr-only">
        {activeOperation ? OPERATION_ANNOUNCEMENTS[activeOperation] : ""}
      </p>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">
          {error}
        </p>
      ) : null}

      {canEdit ? (
        <EntryContentForm
          entry={entry}
          allTags={allTags}
          activeOperation={activeOperation}
          onSave={handleSave}
          onReset={() => promptDelete(false)}
        />
      ) : (
        <p className="rounded-xl bg-blue-50 p-3 text-sm font-medium text-blue-800">
          Content editing becomes available when processing finishes.
        </p>
      )}

      {entry.status === "failed" ? (
        <section
          aria-labelledby="entry-retry-heading"
          className="rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5"
        >
          <h4 id="entry-retry-heading" className="font-extrabold text-blue-950">
            Processing
          </h4>
          <p className="mt-1 text-sm font-medium text-blue-800">
            Run the analysis again without creating a duplicate entry.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isBusy || isRetryQueued}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-blue-800 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-60"
          >
            {activeOperation === "retry" ? (
              <Loader2 aria-hidden="true" className="animate-spin" size={15} />
            ) : (
              <RefreshCw aria-hidden="true" size={15} />
            )}
            {activeOperation === "retry" ? "Retrying…" : isRetryQueued ? "Queued" : "Retry"}
          </button>
          {isRetryQueued ? (
            <p role="status" className="mt-3 text-sm font-bold text-emerald-700">
              Entry queued for processing.
            </p>
          ) : null}
        </section>
      ) : null}

      {canEdit ? (
        <ThumbnailUploader
          entryId={entry.id}
          thumbnail={thumbnail}
          activeOperation={activeOperation}
          runOperation={runOperation}
        />
      ) : null}

      {canEdit ? (
        <section
          aria-labelledby="entry-delete-heading"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5"
        >
          <h4 id="entry-delete-heading" className="font-extrabold text-red-900">
            Delete entry
          </h4>
          {!isConfirmingDelete ? (
            <button
              type="button"
              onClick={() => promptDelete(true)}
              disabled={isBusy}
              className="mt-3 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 aria-hidden="true" size={15} />
              Delete entry
            </button>
          ) : (
            <div className="mt-3 rounded-xl border border-red-200 bg-white p-3">
              <p className="text-sm font-bold text-red-800">
                Permanently delete this entry and its thumbnail?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:opacity-50"
                >
                  {activeOperation === "delete" ? (
                    <Loader2 aria-hidden="true" className="animate-spin" size={15} />
                  ) : (
                    <Trash2 aria-hidden="true" size={15} />
                  )}
                  {activeOperation === "delete" ? "Deleting…" : "Confirm deletion"}
                </button>
                <button
                  type="button"
                  onClick={() => promptDelete(false)}
                  disabled={isBusy}
                  className="rounded-lg bg-white px-3 py-2 text-sm font-bold text-[#1B254B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Keep entry
                </button>
              </div>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
