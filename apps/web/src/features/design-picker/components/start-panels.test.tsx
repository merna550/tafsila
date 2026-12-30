import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { DesignLibraryPanel } from "./DesignLibraryPanel";
import { EntryCards } from "./EntryCards";
import { FilePanel } from "./FilePanel";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

vi.mock("@/features/pattern-import", () => ({ ImportedDrawings: () => <p>imported files</p> }));

const designs = vi.hoisted(() => ({ items: [] as unknown[] }));
vi.mock("@/entities/design", async () => ({
  EditorLink: (await import("@/entities/design/EditorLink")).EditorLink,
  useDesigns: () => ({
    designs: designs.items,
    total: designs.items.length,
    isPending: false,
    error: null,
    hasMore: false,
    isLoadingMore: false,
    loadMore: vi.fn(),
    refetch: vi.fn(),
  }),
  toDesignRow: (item: { id: string; title: string; category: string }) => ({ ...item, updated: "today" }),
}));

describe("EntryCards", () => {
  it("shows three cards, the first disabled with a visible Soon and its reason", () => {
    const html = renderWithIntl(<EntryCards value="file" onChange={vi.fn()} />, "en");
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    for (const text of [
      "From scratch",
      "From one of my designs",
      "From a photo or file",
      "Soon",
      "opens with the full editor",
    ])
      expect(html).toContain(text);
    expect(html).toContain("Workshop");
  });
});

describe("FilePanel", () => {
  it("links the photo path and lists the imported files, and shows the unbuilt formats disabled with Soon", () => {
    const html = renderWithIntl(<FilePanel />, "en");
    expect(html).toContain('href="/designs/new/photos"');
    for (const text of ["PDF file", "DXF file", "SVG file", "outline tracing"]) expect(html).toContain(text);
    expect(html).toContain("imported files");
    expect(html.match(/disabled=""/g)).toHaveLength(3);
  });
});

describe("DesignLibraryPanel", () => {
  it("opens each design on the pattern page", () => {
    designs.items = [{ id: "d1", title: "Blue dress", category: "dress", currentVersionId: "v1" }];
    const html = renderWithIntl(<DesignLibraryPanel />, "en");
    expect(html).toContain('href="/designs/d1"');
    expect(html).toContain('href="/designs/d1/versions/v1/edit"');
    expect(html).toContain("Blue dress");
  });

  it("shows the empty state without designs", () => {
    designs.items = [];
    expect(renderWithIntl(<DesignLibraryPanel />, "en")).toContain("No designs yet");
  });
});
