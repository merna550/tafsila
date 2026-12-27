import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { DataState } from "./DataState";

describe("DataState loading shape", () => {
  it("shows the table skeleton by default so existing screens are unchanged", () => {
    const html = renderWithIntl(
      <DataState isPending isEmpty={false}>
        x
      </DataState>,
      "en",
    );
    expect(html).not.toContain("skeleton-board");
    expect(html).toContain("skeleton-shimmer");
  });

  it.each(["board", "cards", "profile"] as const)("shows the %s skeleton when asked", (skeleton) => {
    const html = renderWithIntl(
      <DataState isPending isEmpty={false} skeleton={skeleton}>
        x
      </DataState>,
      "en",
    );
    expect(html).toContain(`data-testid="skeleton-${skeleton}"`);
  });

  it("shows the content once loaded", () => {
    const html = renderWithIntl(
      <DataState isPending={false} isEmpty={false} skeleton="board">
        loaded
      </DataState>,
      "en",
    );
    expect(html).toContain("loaded");
    expect(html).not.toContain("skeleton");
  });
});
