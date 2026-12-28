import "@testing-library/jest-dom/vitest";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EntryModal from "@/components/EntryModal";
import type { CurioEntry } from "@/components/types";
import { getEntryPlaceholderImage } from "@/lib/ui/entry-placeholders";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  uploadToSignedUrl: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/supabase/client", () => ({
  createBrowserSupabaseClient: () => ({
    storage: { from: () => ({ uploadToSignedUrl: mocks.uploadToSignedUrl }) },
  }),
}));

const entry: CurioEntry = {
  id: "00000000-0000-4000-8000-000000000301",
  title: "Managed entry",
  url: "https://example.com/managed-entry",
  tldr: "A sufficiently detailed summary that can be saved by an administrator.",
  thumbnailUrl: "https://storage.example.test/stored.webp",
  thumbnailOrigin: "automatic",
  status: "ready",
  sourceType: "opensource",
  sourcePublishedAt: "2026-01-15",
  sourceDateKind: "released",
  sourceDateOrigin: "ai",
  tags: [
    {
      id: "00000000-0000-4000-8000-000000000302",
      name: "Research",
      slug: "research",
      color: "#8b5cf6",
    },
  ],
  createdAt: "2026-08-14T00:00:00.000Z",
};

const signedUpload = {
  upload: {
    bucket: "thumbnail_uploads",
    path: `${entry.id}/upload`,
    token: "signed-token",
    contentType: "image/png",
    maximumBytes: 5 * 1024 * 1024,
  },
};

function success(data: unknown) {
  return new Response(JSON.stringify({ data, error: null }), { status: 200 });
}

function failure(message: string) {
  return new Response(JSON.stringify({ data: null, error: { message } }), { status: 500 });
}

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof stubFetch>) {
  return JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
}

function modal(overrides: Partial<CurioEntry> = {}, onClose = vi.fn()) {
  return <EntryModal entry={{ ...entry, ...overrides }} role="administrator" onClose={onClose} />;
}

function openManagement() {
  fireEvent.click(screen.getByRole("button", { name: "Manage entry" }));
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function fileInput() {
  return document.querySelector<HTMLInputElement>('input[type="file"]')!;
}

function chooseImage() {
  const file = new File(["image"], "preview.png", { type: "image/png" });
  fireEvent.change(fileInput(), { target: { files: [file] } });
}

function dialogImage() {
  return screen.getByRole("dialog").querySelector("img")!;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.uploadToSignedUrl.mockResolvedValue({ data: {}, error: null });
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:preview"),
  });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});

afterEach(() => vi.unstubAllGlobals());

describe("EntryModal details", () => {
  it("describes where a source date comes from", () => {
    const { rerender } = render(modal());
    expect(screen.getByText(/Release:/)).toHaveTextContent(
      "Release: JAN 15, 2026 · Extracted from source",
    );

    rerender(modal({ sourceDateKind: null, sourceDateOrigin: "manual" }));
    expect(screen.getByText(/Source:/)).toHaveTextContent("Source: JAN 15, 2026 · Manually set");

    rerender(modal({ sourcePublishedAt: null }));
    expect(screen.getByText("No reliable date found in the source.")).toBeInTheDocument();
  });

  it("explains missing content", () => {
    render(modal({ title: null, tldr: null, tags: [], createdAt: "not-a-date" }));

    expect(screen.getByRole("dialog", { name: "Untitled entry" })).toBeInTheDocument();
    expect(screen.getByText("No summary is available yet.")).toBeInTheDocument();
    expect(screen.getByText("No tags assigned.")).toBeInTheDocument();
    expect(screen.getByText("Added Date unavailable")).toBeInTheDocument();
  });

  it("shows processing problems in both views", () => {
    render(modal({ status: "failed", errorCode: "SOURCE_RETRIEVAL_FAILED" }));

    const message = "Curio could not read this public source. Check the link and retry.";
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    openManagement();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });
});

describe("EntryModal content form", () => {
  it("restores the saved content on reset and discards the draft on exit", () => {
    render(modal());
    openManagement();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Changed title" } });
    fireEvent.change(screen.getByLabelText("Summary"), { target: { value: "Too short" } });
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    click("Reset changes");
    expect(screen.getByLabelText("Title")).toHaveValue(entry.title);
    expect(screen.getByLabelText("Summary")).toHaveValue(entry.tldr);

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Changed title" } });
    click("Back to details");
    openManagement();
    expect(screen.getByLabelText("Title")).toHaveValue(entry.title);
  });

  it("starts from the processed content when an open entry becomes ready", () => {
    const { rerender } = render(modal({ status: "analyzing", title: null, tldr: null, tags: [] }));
    openManagement();
    rerender(modal());

    expect(screen.getByLabelText("Title")).toHaveValue(entry.title);
    expect(screen.getByLabelText("Summary")).toHaveValue(entry.tldr);
    expect(screen.getByRole("button", { name: "Research, selected" })).toBeInTheDocument();
  });

  it("keeps the draft when the entry refreshes during an edit", () => {
    const { rerender } = render(modal());
    openManagement();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Changed title" } });
    rerender(modal({ thumbnailUrl: "https://storage.example.test/refreshed.webp" }));

    expect(screen.getByLabelText("Title")).toHaveValue("Changed title");
  });

  it("only sends the source date when it changed", async () => {
    const onClose = vi.fn();
    const fetchMock = stubFetch(success({ id: entry.id }));
    render(modal({}, onClose));
    openManagement();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "  Trimmed title  " } });
    click("Save changes");

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock)).toEqual({
      title: "Trimmed title",
      tldr: entry.tldr,
      sourceType: "opensource",
      tagIds: [entry.tags[0]!.id],
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("sends a corrected source date with its type", async () => {
    const fetchMock = stubFetch(success({ id: entry.id }));
    render(modal());
    openManagement();
    fireEvent.change(screen.getByLabelText("Source date"), { target: { value: "2025-12-24" } });
    click("Source date type: Release");
    fireEvent.click(screen.getByRole("option", { name: "Video upload" }));
    click("Save changes");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock)).toMatchObject({
      sourcePublishedAt: "2025-12-24",
      sourceDateKind: "uploaded",
    });
  });

  it("clears an unreliable source date", async () => {
    const fetchMock = stubFetch(success({ id: entry.id }));
    render(modal());
    openManagement();
    click("Clear date");
    expect(screen.queryByRole("button", { name: "Clear date" })).not.toBeInTheDocument();
    click("Save changes");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock)).toMatchObject({ sourcePublishedAt: null, sourceDateKind: null });
  });

  it("rejects a future source date without calling the API", async () => {
    const fetchMock = stubFetch();
    render(modal());
    openManagement();
    fireEvent.change(screen.getByLabelText("Source date"), { target: { value: "2999-01-01" } });
    click("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a valid source date that is not in the future.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
});

describe("EntryModal thumbnail replacement", () => {
  it.each([
    {
      step: "prepare",
      responses: () => [failure("Preparation refused.")],
      message: "Preparation refused.",
    },
    {
      step: "transfer",
      responses: () => [success(signedUpload)],
      transferError: new Error("internal storage detail"),
      message: "The image could not be transferred to private storage.",
    },
    {
      step: "finalize",
      responses: () => [success(signedUpload), failure("Validation refused.")],
      message: "Validation refused.",
    },
  ])("keeps the selected image when the $step step fails", async (scenario) => {
    stubFetch(...scenario.responses());
    if (scenario.transferError) {
      mocks.uploadToSignedUrl.mockResolvedValueOnce({ data: null, error: scenario.transferError });
    }
    render(modal());
    openManagement();
    chooseImage();
    click("Upload");

    expect(await screen.findByRole("alert")).toHaveTextContent(scenario.message);
    expect(screen.getByRole("button", { name: "Upload" })).toBeEnabled();
    expect(dialogImage()).toHaveAttribute("src", "blob:preview");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("returns to the stored image when the selection is cancelled or unreadable", () => {
    render(modal());
    openManagement();

    chooseImage();
    expect(dialogImage()).toHaveAttribute("src", "blob:preview");
    fireEvent.change(fileInput(), { target: { files: [] } });
    expect(dialogImage()).toHaveAttribute("src", entry.thumbnailUrl);
    expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();

    chooseImage();
    fireEvent.error(dialogImage());
    expect(screen.getByRole("alert")).toHaveTextContent("This image could not be previewed.");
    expect(dialogImage()).toHaveAttribute("src", entry.thumbnailUrl);
    expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  });

  it("shares a broken stored image between both views", () => {
    render(modal());
    openManagement();
    fireEvent.error(dialogImage());
    expect(dialogImage()).toHaveAttribute("src", getEntryPlaceholderImage(entry.id));

    click("Back to details");
    expect(dialogImage()).toHaveAttribute("src", getEntryPlaceholderImage(entry.id));
    expect(screen.getByText("No preview")).toBeInTheDocument();
  });
});

describe("EntryModal retry and deletion", () => {
  it("reports a refused retry and allows another attempt", async () => {
    stubFetch(failure("Processing is unavailable."));
    render(modal({ status: "failed" }));
    openManagement();
    click("Retry");

    expect(await screen.findByText("Processing is unavailable.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
  });

  it("remembers a queued retry after leaving the management view", async () => {
    stubFetch(success({ id: entry.id, status: "queued" }));
    const { rerender } = render(modal({ status: "failed" }));
    openManagement();
    click("Retry");
    expect(await screen.findByText("Entry queued for processing.")).toBeInTheDocument();

    click("Back to details");
    openManagement();
    expect(screen.getByRole("button", { name: "Queued" })).toBeDisabled();

    // The entry can finish between two refreshes, without an observed processing state.
    rerender(modal());
    rerender(modal({ status: "failed" }));
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
  });

  it("deletes only after confirmation, then closes and refreshes", async () => {
    const onClose = vi.fn();
    const fetchMock = stubFetch(success({ id: entry.id, deleted: true }));
    render(modal({}, onClose));
    openManagement();

    click("Delete entry");
    click("Keep entry");
    expect(screen.queryByRole("button", { name: "Confirm deletion" })).not.toBeInTheDocument();
    click("Delete entry");
    click("Reset changes");
    expect(screen.queryByRole("button", { name: "Confirm deletion" })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    click("Delete entry");
    click("Confirm deletion");
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `/api/v1/entries/${entry.id}`,
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
