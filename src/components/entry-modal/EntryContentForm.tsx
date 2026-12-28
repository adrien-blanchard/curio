import { useState } from "react";
import { Check, Loader2, RotateCcw, Save } from "lucide-react";

import CustomSelect, { type SelectOption } from "../CustomSelect";
import type { EntryChanges } from "../entry-requests";
import type { CurioEntry, CurioTag, SourceType } from "../types";
import type { EntryOperation } from "./use-exclusive-operation";
import { catalogCardStyles } from "@/lib/ui/catalog-card-styles";
import { SOURCE_DATE_LABELS, type SourceDateKind } from "@/lib/ui/source-age";
import { getTintedTagStyle } from "@/lib/ui/tag-colors";

// These limits match the update API.
const TITLE_LENGTH = { min: 3, max: 100 };
const SUMMARY_LENGTH = { min: 30, max: 800 };
const MAX_ENTRY_TAGS = 10;

const SOURCE_TYPE_OPTIONS = [
  {
    label: "Open source",
    value: "opensource",
    description: "Source code or materials are publicly available.",
  },
  {
    label: "Proprietary",
    value: "proprietary",
    description: "Access or usage is restricted by its owner.",
  },
] satisfies SelectOption[];

const SOURCE_DATE_KIND_OPTIONS: SelectOption[] = Object.entries(SOURCE_DATE_LABELS).map(
  ([value, label]) => ({ value, label }),
);

type EntryDraft = {
  title: string;
  tldr: string;
  sourceType: SourceType;
  /** An empty string means that the date is unknown. */
  sourceDate: string;
  sourceDateKind: SourceDateKind;
  tagIds: string[];
};

type EntryContentFormProps = {
  entry: CurioEntry;
  allTags: CurioTag[];
  activeOperation: EntryOperation | null;
  onSave: (changes: EntryChanges) => void;
  onReset: () => void;
};

function createDraft(entry: CurioEntry): EntryDraft {
  return {
    title: entry.title ?? "",
    tldr: entry.tldr ?? "",
    sourceType: entry.sourceType,
    sourceDate: entry.sourcePublishedAt ?? "",
    sourceDateKind: entry.sourceDateKind ?? "published",
    tagIds: entry.tags.map((tag) => tag.id),
  };
}

function getChanges(entry: CurioEntry, draft: EntryDraft): EntryChanges {
  const { sourceDate, sourceDateKind } = draft;
  const isSourceDateChanged =
    sourceDate !== (entry.sourcePublishedAt ?? "") ||
    (sourceDate !== "" && sourceDateKind !== entry.sourceDateKind);

  return {
    title: draft.title.trim(),
    tldr: draft.tldr.trim(),
    sourceType: draft.sourceType,
    tagIds: draft.tagIds,
    // Sending a date marks it as manually corrected, so an untouched one is left out.
    ...(isSourceDateChanged
      ? {
          sourcePublishedAt: sourceDate || null,
          sourceDateKind: sourceDate ? sourceDateKind : null,
        }
      : {}),
  };
}

export default function EntryContentForm({
  entry,
  allTags,
  activeOperation,
  onSave,
  onReset,
}: EntryContentFormProps) {
  const [draft, setDraft] = useState(() => createDraft(entry));
  const isBusy = activeOperation !== null;
  const isTagLimitReached = draft.tagIds.length >= MAX_ENTRY_TAGS;
  const canSave =
    draft.title.trim().length >= TITLE_LENGTH.min &&
    draft.tldr.trim().length >= SUMMARY_LENGTH.min &&
    draft.tagIds.length <= MAX_ENTRY_TAGS;

  const updateDraft = (changes: Partial<EntryDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  const toggleTag = (tagId: string) =>
    updateDraft({
      tagIds: draft.tagIds.includes(tagId)
        ? draft.tagIds.filter((currentId) => currentId !== tagId)
        : [...draft.tagIds, tagId],
    });

  return (
    <section
      aria-labelledby="entry-edit-heading"
      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
    >
      <h4 id="entry-edit-heading" className="font-extrabold text-[#1B254B]">
        Edit content
      </h4>
      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="entry-edit-title" className="text-sm font-bold text-[#1B254B]">
            Title
          </label>
          <input
            id="entry-edit-title"
            value={draft.title}
            onChange={(event) => updateDraft({ title: event.target.value })}
            disabled={isBusy}
            minLength={TITLE_LENGTH.min}
            maxLength={TITLE_LENGTH.max}
            className="mt-2 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-[#1B254B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="entry-edit-summary" className="text-sm font-bold text-[#1B254B]">
            Summary
          </label>
          <textarea
            id="entry-edit-summary"
            value={draft.tldr}
            onChange={(event) => updateDraft({ tldr: event.target.value })}
            disabled={isBusy}
            minLength={SUMMARY_LENGTH.min}
            maxLength={SUMMARY_LENGTH.max}
            rows={5}
            className="mt-2 w-full resize-y rounded-xl border border-border bg-white px-3 py-2 text-sm text-[#1B254B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
        <div>
          <p className="text-sm font-bold text-[#1B254B]">Source type</p>
          <CustomSelect
            ariaLabel="Source type"
            options={SOURCE_TYPE_OPTIONS}
            value={draft.sourceType}
            onChange={(value) => updateDraft({ sourceType: value as SourceType })}
            disabled={isBusy}
            className="mt-2 w-full"
            dropdownClassName="w-[min(24rem,calc(100vw-1.5rem))]"
          />
        </div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <label htmlFor="entry-source-date" className="text-sm font-bold text-[#1B254B]">
            Source date
          </label>
          <p id="source-date-help" className="mt-1 text-xs leading-relaxed text-slate-500">
            Publication or release date from the original source. Leave blank if unknown. Your
            correction is kept when processing is retried.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              id="entry-source-date"
              type="date"
              value={draft.sourceDate}
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
              aria-describedby="source-date-help"
              disabled={isBusy}
              onChange={(event) => updateDraft({ sourceDate: event.target.value })}
              className="min-w-0 rounded-xl border border-border bg-white px-3 py-2 text-sm text-[#1B254B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <CustomSelect
              ariaLabel="Source date type"
              value={draft.sourceDateKind}
              options={SOURCE_DATE_KIND_OPTIONS}
              onChange={(value) => updateDraft({ sourceDateKind: value as SourceDateKind })}
              disabled={isBusy || !draft.sourceDate}
            />
            {draft.sourceDate ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => updateDraft({ sourceDate: "" })}
                className="text-xs font-bold text-slate-500 hover:text-primary"
              >
                Clear date
              </button>
            ) : null}
          </div>
        </div>
        <fieldset>
          <legend className="text-sm font-bold text-[#1B254B]">Tags</legend>
          <p id="entry-edit-tags-help" className="mt-1 text-xs font-medium text-slate-500">
            Choose up to {MAX_ENTRY_TAGS} existing tags. New tags are managed by an administrator.
          </p>
          {allTags.length ? (
            <div
              className="mt-3 flex max-h-48 flex-wrap content-start gap-2 overflow-y-auto rounded-2xl bg-white p-3"
              aria-describedby="entry-edit-tags-help entry-edit-tags-count"
            >
              {allTags.map((tag) => {
                const isSelected = draft.tagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${tag.name}, ${isSelected ? "selected" : "not selected"}`}
                    onClick={() => toggleTag(tag.id)}
                    disabled={isBusy || (!isSelected && isTagLimitReached)}
                    className={`${catalogCardStyles.tag} inline-flex items-center gap-1.5 transition-[opacity,transform,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
                      isSelected
                        ? "shadow-[0_4px_12px_rgba(15,23,42,0.12)]"
                        : "opacity-55 hover:scale-[1.02] hover:opacity-90"
                    }`}
                    style={getTintedTagStyle(tag.color)}
                  >
                    {isSelected ? <Check aria-hidden="true" size={13} strokeWidth={3} /> : null}
                    {tag.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm font-medium text-slate-500">No tags are available.</p>
          )}
          <p
            id="entry-edit-tags-count"
            aria-live="polite"
            className="mt-2 text-right text-xs font-medium text-slate-500"
          >
            {draft.tagIds.length} of {MAX_ENTRY_TAGS} selected
          </p>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onSave(getChanges(entry, draft))}
            disabled={isBusy || !canSave}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {activeOperation === "save" ? (
              <Loader2 aria-hidden="true" className="animate-spin" size={15} />
            ) : (
              <Save aria-hidden="true" size={15} />
            )}
            {activeOperation === "save" ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(createDraft(entry));
              onReset();
            }}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#1B254B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RotateCcw aria-hidden="true" size={15} />
            Reset changes
          </button>
        </div>
      </div>
    </section>
  );
}
