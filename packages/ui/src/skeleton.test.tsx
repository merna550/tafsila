import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Skeleton } from "./skeleton";
import { BOARD_COLUMNS } from "./skeleton-shapes";

describe("Skeleton", () => {
  it.each(["line", "block", "circle", "table", "cards", "board", "profile"] as const)(
    "hides the %s variant from screen readers",
    (variant) => {
      expect(renderToStaticMarkup(<Skeleton variant={variant} />)).toContain('aria-hidden="true"');
    },
  );

  it("draws one column per stage on the board", () => {
    const html = renderToStaticMarkup(<Skeleton variant="board" />);
    expect(html).toContain('data-testid="skeleton-board"');
    expect(html.match(/w-64/g)).toHaveLength(BOARD_COLUMNS);
  });

  it("draws the requested number of cards", () => {
    const html = renderToStaticMarkup(<Skeleton variant="cards" rows={3} />);
    expect(html.match(/h-28/g)).toHaveLength(3);
  });

  it("draws the table skeleton as one box", () => {
    expect(renderToStaticMarkup(<Skeleton variant="table" />)).toContain("shadow-card");
  });

  it("shimmers instead of pulsing", () => {
    const html = renderToStaticMarkup(<Skeleton variant="table" />);
    expect(html).toContain("skeleton-shimmer");
    expect(html).not.toContain("animate-pulse");
  });
});
