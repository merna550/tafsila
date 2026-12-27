import type { DesignListItem } from "@tafsila/schemas";
import type { PatternScene } from "@tafsila/engine/viewer";
import type { AnchorHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { DesignChoice } from "./DesignChoice";
import { QuickPreview } from "./QuickPreview";

const state = vi.hoisted(() => ({ designs: [] as unknown[], pending: false }));

vi.mock("@/shared/i18n", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/shared/i18n")),
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));
vi.mock("@/entities/design", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/entities/design")),
  useDesigns: () => ({
    designs: state.designs,
    isPending: state.pending,
    hasMore: false,
    isLoadingMore: false,
    loadMore: () => undefined,
  }),
}));

const CLIENT = "00000000-0000-4000-8000-000000000001";

/**
 * Builds a list item.
 *
 * @param id - Design id.
 * @param versioned - Whether it has a saved version.
 * @returns The item.
 */
function design(id: string, versioned: boolean): DesignListItem {
  return {
    id,
    title: `Design ${id}`,
    category: "dress",
    currentVersionId: versioned ? "v1" : null,
    summary: { versionCount: versioned ? 1 : 0, currentStatus: null, clientName: null },
  } as DesignListItem;
}

describe("DesignChoice", () => {
  beforeEach(() => {
    state.pending = false;
  });

  it("disables a design with no saved version and says why, in words", () => {
    state.designs = [design("a", true), design("b", false)];
    const html = renderWithIntl(
      <DesignChoice clientId={CLIENT} value={null} onChange={() => undefined} />,
      "en",
    );
    expect(html).toContain("Design a");
    expect(html).toContain("No saved version");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-describedby=[^>]*>/);
  });

  it("keeps the new-pattern link, with her chip, under a non-empty list", () => {
    state.designs = [design("a", true)];
    const html = renderWithIntl(
      <DesignChoice clientId={CLIENT} value={null} onChange={() => undefined} />,
      "en",
    );
    expect(html).toContain(`href="/designs/new?clientId=${CLIENT}"`);
  });

  it("shows the empty state with the new-pattern link for her when the library is empty", () => {
    state.designs = [];
    const html = renderWithIntl(
      <DesignChoice clientId={CLIENT} value={null} onChange={() => undefined} />,
      "en",
    );
    expect(html).toContain("You have no patterns yet");
    expect(html).toContain(`href="/designs/new?clientId=${CLIENT}"`);
  });
});

describe("QuickPreview", () => {
  const scene = {
    widthMm: 100,
    heightMm: 100,
    pieces: [
      { id: "p", cutD: "M0 0", stitchD: "M0 0", grainD: "", edges: [], notches: [], darts: [], labels: [] },
    ],
  } as unknown as PatternScene;

  it("draws nothing before a choice", () => {
    const html = renderWithIntl(<QuickPreview chosen={false} preview={{ status: "idle" }} />, "en");
    expect(html).toContain("Choose a pattern to see its pieces.");
    expect(html).not.toContain("pattern-thumbnail");
  });

  it("shows a skeleton while drafting and the pieces when done", () => {
    const running = renderWithIntl(<QuickPreview chosen preview={{ status: "running" }} />, "en");
    expect(running).not.toContain("pattern-thumbnail");
    expect(running).toContain("skeleton-shimmer");
    const done = renderWithIntl(<QuickPreview chosen preview={{ status: "done", scene }} />, "en");
    expect(done).toContain("pattern-thumbnail");
  });

  it("notes a failed validation without hiding the drawing", () => {
    const preview = { status: "done", scene, result: { validation: { status: "fail" } } };
    const html = renderWithIntl(<QuickPreview chosen preview={preview as never} />, "en");
    expect(html).toContain("did not pass every check");
    expect(html).toContain("pattern-thumbnail");
  });
});
