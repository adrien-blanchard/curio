import { AlertTriangle, Loader2 } from "lucide-react";

import AuthorAvatar, { getAuthorDetails } from "../AuthorAvatar";
import { ENTRY_STATUS_LABELS, isEntryProcessing } from "../processing-state";
import SourceAgeBadge from "../SourceAgeBadge";
import type { CurioEntry } from "../types";
import ProcessingNotices from "./ProcessingNotices";
import type { EntryThumbnail } from "./use-entry-thumbnail";
import { catalogCardStyles } from "@/lib/ui/catalog-card-styles";
import { SOURCE_DATE_LABELS } from "@/lib/ui/source-age";
import { getTintedTagStyle } from "@/lib/ui/tag-colors";

type EntryDetailsProps = {
  entry: CurioEntry;
  thumbnail: EntryThumbnail;
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  })
    .format(date)
    .toUpperCase();
}

/** The read-only view of an entry. */
export default function EntryDetails({ entry, thumbnail }: EntryDetailsProps) {
  const visibleStatus = entry.status === "ready" ? null : entry.status;

  return (
    <div className="space-y-6">
      <div className={`${catalogCardStyles.media} rounded-3xl`}>
        {/* Runtime thumbnail hosts are deployment-restricted; fallbacks are bundled locally. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbnail.url}
          alt=""
          className="h-full w-full object-cover"
          onError={thumbnail.markFailed}
        />
        <span className={catalogCardStyles.sourceBadge}>
          {entry.sourceType === "opensource" ? "Open source" : "Proprietary"}
        </span>
        {thumbnail.isPlaceholder ? (
          <span className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white/65 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-700 shadow-sm ring-1 ring-white/70 backdrop-blur-md">
            No preview
          </span>
        ) : null}
        {visibleStatus ? (
          <span
            aria-label={`Status: ${ENTRY_STATUS_LABELS[visibleStatus]}`}
            className={`absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.13em] backdrop-blur ${
              visibleStatus === "failed" ? "bg-red-950/75 text-white" : "bg-white text-primary"
            }`}
          >
            {isEntryProcessing(entry) ? (
              <Loader2 aria-hidden="true" className="animate-spin" size={12} />
            ) : null}
            {visibleStatus === "failed" ? <AlertTriangle aria-hidden="true" size={12} /> : null}
            {ENTRY_STATUS_LABELS[visibleStatus]}
          </span>
        ) : null}
      </div>

      <ProcessingNotices entry={entry} />

      <div className="flex flex-wrap items-center gap-4">
        <time title="Added to Curio" className={catalogCardStyles.date} dateTime={entry.createdAt}>
          Added {formatDate(entry.createdAt)}
        </time>
        {entry.authorEmail ? (
          <span className="inline-flex items-center gap-2 border-l border-slate-200 pl-4 text-sm font-bold text-slate-500">
            <AuthorAvatar
              email={entry.authorEmail}
              displayName={entry.authorDisplayName}
              src={entry.authorAvatarUrl}
              size={26}
            />
            <span>
              {getAuthorDetails(entry.authorEmail, entry.authorDisplayName).displayName}
              <span className="sr-only"> ({entry.authorEmail})</span>
            </span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <SourceAgeBadge date={entry.sourcePublishedAt} kind={entry.sourceDateKind} />
        {entry.sourcePublishedAt ? (
          <span>
            {entry.sourceDateKind ? SOURCE_DATE_LABELS[entry.sourceDateKind] : "Source"}:{" "}
            <time dateTime={entry.sourcePublishedAt}>{formatDate(entry.sourcePublishedAt)}</time>
            {entry.sourceDateOrigin === "manual" ? " · Manually set" : " · Extracted from source"}
          </span>
        ) : (
          <span>No reliable date found in the source.</span>
        )}
      </div>

      <section aria-labelledby="entry-summary-heading">
        <h3
          id="entry-summary-heading"
          className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary"
        >
          Summary
        </h3>
        <p className="mt-3 whitespace-pre-wrap text-base font-medium leading-relaxed text-slate-600">
          {entry.tldr ?? "No summary is available yet."}
        </p>
      </section>

      <section aria-labelledby="entry-tags-heading">
        <h3
          id="entry-tags-heading"
          className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary"
        >
          Tags
        </h3>
        {entry.tags.length ? (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tags">
            {entry.tags.map((tag) => (
              <li
                key={tag.id}
                className={catalogCardStyles.tag}
                style={getTintedTagStyle(tag.color)}
              >
                {tag.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm font-medium text-slate-500">No tags assigned.</p>
        )}
      </section>
    </div>
  );
}
