import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Loader2 } from "lucide-react";

import { uploadEntryThumbnail } from "../entry-requests";
import type { EntryThumbnail } from "./use-entry-thumbnail";
import type { EntryOperation, RunOperation } from "./use-exclusive-operation";

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const ACCEPTED_THUMBNAIL_TYPES = ["image/jpeg", "image/png", "image/webp"];

type ThumbnailUploaderProps = {
  entryId: string;
  thumbnail: EntryThumbnail;
  activeOperation: EntryOperation | null;
  runOperation: RunOperation;
};

type Selection = { file: File; previewUrl: string };

function getFileProblem(file: File): string | null {
  if (!ACCEPTED_THUMBNAIL_TYPES.includes(file.type)) return "Choose a JPEG, PNG, or WebP image.";
  if (file.size > MAX_THUMBNAIL_BYTES) return "The image must be 5 MiB or smaller.";
  return null;
}

export default function ThumbnailUploader({
  entryId,
  thumbnail,
  activeOperation,
  runOperation,
}: ThumbnailUploaderProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUpdated, setIsUpdated] = useState(false);
  const isBusy = activeOperation !== null;
  const previewUrl = selection?.previewUrl;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const problem = file ? getFileProblem(file) : null;
    setError(problem);
    setIsUpdated(false);

    if (!file || problem) {
      setSelection(null);
      event.target.value = "";
      return;
    }
    setSelection({ file, previewUrl: URL.createObjectURL(file) });
  };

  const handleImageError = () => {
    if (selection) {
      setSelection(null);
      setError("This image could not be previewed.");
    } else {
      thumbnail.markFailed();
    }
  };

  const handleUpload = async () => {
    if (!selection) return;

    await runOperation("upload", async () => {
      setError(null);
      setIsUpdated(false);
      try {
        thumbnail.replace(await uploadEntryThumbnail(entryId, selection.file));
        setSelection(null);
        setIsUpdated(true);
        if (fileInputRef.current) fileInputRef.current.value = "";
        router.refresh();
      } catch (uploadError: unknown) {
        setError(
          uploadError instanceof Error
            ? uploadError.message
            : "The thumbnail could not be uploaded.",
        );
      }
    });
  };

  return (
    <section
      aria-labelledby="thumbnail-upload-heading"
      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
    >
      <h4 id="thumbnail-upload-heading" className="font-extrabold text-[#1B254B]">
        Replace thumbnail
      </h4>
      <p id="thumbnail-help" className="mt-1 text-xs font-medium text-slate-500">
        JPEG, PNG, or WebP, up to 5 MiB.
      </p>
      <div className="mt-4 overflow-hidden rounded-2xl bg-white">
        {/* Runtime thumbnail hosts are deployment-restricted; fallbacks are bundled locally. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl ?? thumbnail.url}
          alt=""
          className="aspect-[21/9] h-auto w-full object-cover"
          onError={handleImageError}
        />
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_THUMBNAIL_TYPES.join(",")}
          aria-describedby="thumbnail-help"
          onChange={handleFileChange}
          disabled={isBusy}
          className="min-w-0 flex-1 text-sm text-[#47548C] file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-xs file:font-bold file:text-primary hover:file:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="button"
          onClick={handleUpload}
          disabled={!selection || isBusy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B254B] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#293665] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B254B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {activeOperation === "upload" ? (
            <Loader2 aria-hidden="true" className="animate-spin" size={16} />
          ) : (
            <ImageUp aria-hidden="true" size={16} />
          )}
          {activeOperation === "upload" ? "Uploading…" : "Upload"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-bold text-red-700">
          {error}
        </p>
      ) : null}
      {isUpdated ? (
        <p role="status" className="mt-3 text-sm font-bold text-emerald-700">
          Thumbnail updated.
        </p>
      ) : null}
    </section>
  );
}
