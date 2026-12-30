import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DropZone } from "./drop-zone";

describe("DropZone", () => {
  it("shows its texts and button, and answers a file over it", () => {
    const zone = (isDragging: boolean) =>
      renderToStaticMarkup(
        <DropZone isDragging={isDragging} title={<h2>Drop here</h2>} hint="Up to 2 MB">
          <button type="button">Choose</button>
        </DropZone>,
      );
    for (const text of ["Drop here", "Up to 2 MB", "Choose", "border-dashed"])
      expect(zone(false)).toContain(text);
    expect(zone(false)).toContain("bg-primary-soft");
    expect(zone(true)).toContain("border-primary");
  });
});
