import { getRequestErrorMessage, readApiEnvelope } from "./api-envelope";
import type { EntryStatus, SourceType } from "./types";
import {
  fetchWithTimeout,
  RequestTimeoutError,
  THUMBNAIL_PREPARATION_TIMEOUT_MS,
  THUMBNAIL_UPLOAD_TIMEOUT_MS,
  withTimeout,
} from "@/lib/http/fetch-with-timeout";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { SourceDateKind } from "@/lib/ui/source-age";

export type EntryChanges = {
  title: string;
  tldr: string;
  sourceType: SourceType;
  tagIds: string[];
  /** Omit both source fields to leave the stored date and its provenance untouched. */
  sourcePublishedAt?: string | null;
  sourceDateKind?: SourceDateKind | null;
};

type ThumbnailUploadPreparation = {
  upload: {
    bucket: "thumbnail_uploads";
    path: string;
    token: string;
    contentType: "image/jpeg" | "image/png" | "image/webp";
    maximumBytes: number;
  };
};

type EntryRequest = {
  method: "POST" | "PATCH" | "DELETE";
  action?: "retry" | "thumbnail";
  body?: unknown;
  timeoutMs?: number;
  timeoutMessage: string;
  failureMessage: string;
};

/** Resolves with the response data, or rejects with a message that is safe to display. */
async function requestEntry<T>(
  entryId: string,
  { method, action, body, timeoutMs, timeoutMessage, failureMessage }: EntryRequest,
): Promise<T> {
  const endpoint = `/api/v1/entries/${encodeURIComponent(entryId)}`;
  const response = await fetchWithTimeout(
    action ? `${endpoint}/${action}` : endpoint,
    {
      method,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    { timeoutMs, timeoutMessage },
  );
  const envelope = await readApiEnvelope<T>(response);
  if (!response.ok || envelope.error || !envelope.data) {
    throw new Error(getRequestErrorMessage(response, envelope.error, failureMessage));
  }
  return envelope.data;
}

export async function updateEntry(entryId: string, changes: EntryChanges): Promise<void> {
  await requestEntry<{ id: string }>(entryId, {
    method: "PATCH",
    body: changes,
    timeoutMessage: "Saving took too long. Check your connection and try again.",
    failureMessage: "The entry could not be updated.",
  });
}

export async function deleteEntry(entryId: string): Promise<void> {
  await requestEntry<{ id: string; deleted: true }>(entryId, {
    method: "DELETE",
    timeoutMessage: "Deleting took too long. Check your connection and try again.",
    failureMessage: "The entry could not be deleted.",
  });
}

export async function retryEntry(entryId: string): Promise<void> {
  await requestEntry<{ id: string; status: EntryStatus }>(entryId, {
    method: "POST",
    action: "retry",
    timeoutMessage: "Retrying took too long. Check your connection and try again.",
    failureMessage: "This entry could not be retried.",
  });
}

/**
 * Replaces a thumbnail in three steps: the API signs an upload, the browser sends the file to
 * private storage, then the API validates it and attaches it. Resolves with the new image URL.
 */
export async function uploadEntryThumbnail(entryId: string, file: File): Promise<string> {
  const { upload } = await requestEntry<ThumbnailUploadPreparation>(entryId, {
    method: "POST",
    action: "thumbnail",
    body: { action: "prepare", contentType: file.type, fileSize: file.size },
    timeoutMs: THUMBNAIL_PREPARATION_TIMEOUT_MS,
    timeoutMessage: "Preparing the upload took too long. Check your connection and try again.",
    failureMessage: "The thumbnail upload could not be prepared.",
  });

  const transferTimeout = {
    timeoutMs: THUMBNAIL_UPLOAD_TIMEOUT_MS,
    timeoutMessage: "Uploading took too long. Check your connection and try again.",
  };
  const { error } = await withTimeout(
    createBrowserSupabaseClient({
      fetch: (input, init) => fetchWithTimeout(input, init, transferTimeout),
    })
      .storage.from(upload.bucket)
      .uploadToSignedUrl(upload.path, upload.token, file, {
        cacheControl: "0",
        contentType: file.type,
      }),
    transferTimeout,
  );
  if (error) {
    const { originalError } = error as { originalError?: unknown };
    if (originalError instanceof RequestTimeoutError) throw originalError;
    throw new Error("The image could not be transferred to private storage.");
  }

  const { thumbnailUrl } = await requestEntry<{ id: string; thumbnailUrl: string }>(entryId, {
    method: "POST",
    action: "thumbnail",
    body: { action: "finalize", uploadPath: upload.path },
    timeoutMs: THUMBNAIL_PREPARATION_TIMEOUT_MS,
    timeoutMessage: "Validating the thumbnail took too long. Check your connection and try again.",
    failureMessage: "The thumbnail could not be validated and attached.",
  });
  return thumbnailUrl;
}
