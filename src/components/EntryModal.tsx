"use client";

import { useId, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, SlidersHorizontal } from "lucide-react";

import Dialog from "./Dialog";
import EntryDetails from "./entry-modal/EntryDetails";
import EntryManagement from "./entry-modal/EntryManagement";
import { useEntryThumbnail } from "./entry-modal/use-entry-thumbnail";
import { useExclusiveOperation } from "./entry-modal/use-exclusive-operation";
import { useQueuedRetry } from "./entry-modal/use-queued-retry";
import { canManageEntry, type CurioEntry, type CurioTag, type UserRole } from "./types";

type EntryModalProps = {
  entry: CurioEntry;
  /** Complete organization taxonomy; entry tags are a safe fallback for isolated renders. */
  allTags?: CurioTag[];
  role: UserRole;
  currentUserId?: string;
  onClose: () => void;
};

/** Shows one entry, and holds the state shared by its read-only and management views. */
export default function EntryModal({
  entry,
  allTags = entry.tags,
  role,
  currentUserId,
  onClose,
}: EntryModalProps) {
  const managementPanelId = useId();
  const manageButtonRef = useRef<HTMLButtonElement>(null);
  const [isManaging, setIsManaging] = useState(false);
  const thumbnail = useEntryThumbnail(entry);
  const { activeOperation, runOperation } = useExclusiveOperation();
  const { isRetryQueued, markRetryQueued } = useQueuedRetry(entry);
  const canManage = canManageEntry(role, currentUserId, entry.createdBy);
  const entryTitle = entry.title ?? "Untitled entry";
  const isBusy = activeOperation !== null;

  const toggleManagement = () => {
    if (isManaging) manageButtonRef.current?.focus();
    setIsManaging(!isManaging);
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      closeDisabled={isBusy}
      title={entryTitle}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="w-full rounded-xl bg-[#E9EDF7] px-4 py-2.5 text-sm font-bold text-[#1B254B] transition-colors hover:bg-[#DDE3F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-50 sm:w-auto"
          >
            Close
          </button>
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            {canManage ? (
              <button
                ref={manageButtonRef}
                type="button"
                onClick={toggleManagement}
                disabled={isBusy}
                aria-expanded={isManaging}
                aria-controls={isManaging ? managementPanelId : undefined}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B254B] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#293665] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B254B] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              >
                {isManaging ? (
                  <ArrowLeft aria-hidden="true" size={16} />
                ) : (
                  <SlidersHorizontal aria-hidden="true" size={16} />
                )}
                {isManaging ? "Back to details" : "Manage entry"}
              </button>
            ) : null}
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open original: ${entryTitle}`}
              title="Open original"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-blue-50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ExternalLink aria-hidden="true" size={18} />
            </a>
          </div>
        </div>
      }
    >
      {isManaging ? (
        <EntryManagement
          id={managementPanelId}
          entry={entry}
          allTags={allTags}
          thumbnail={thumbnail}
          activeOperation={activeOperation}
          runOperation={runOperation}
          isRetryQueued={isRetryQueued}
          onRetryQueued={markRetryQueued}
          onClose={onClose}
        />
      ) : (
        <EntryDetails entry={entry} thumbnail={thumbnail} />
      )}
    </Dialog>
  );
}
