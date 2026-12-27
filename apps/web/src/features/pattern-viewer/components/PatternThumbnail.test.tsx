import type { PatternScene } from "@tafsila/engine/viewer";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PatternThumbnail } from "./PatternThumbnail";

/**
 * Builds a minimal piece.
 *
 * @param id - Piece id.
 * @returns A piece with one cut path.
 */
function piece(id: string): PatternScene["pieces"][number] {
  return {
    id,
    cutD: "M0 0L10 0L10 10Z",
    stitchD: "M1 1L9 1L9 9Z",
    grainD: "",
    edges: [],
    notches: [],
    darts: [],
    labels: [],
  } as unknown as PatternScene["pieces"][number];
}

describe("PatternThumbnail", () => {
  it("draws one group per piece on the sheet and names the drawing", () => {
    const scene = { widthMm: 400, heightMm: 300, pieces: [piece("a"), piece("b")] } as PatternScene;
    const html = renderToStaticMarkup(<PatternThumbnail scene={scene} label="Quick preview" />);
    expect(html).toContain('viewBox="0 0 400 300"');
    expect(html).toContain('aria-label="Quick preview"');
    expect(html.match(/data-piece-id=/g)).toHaveLength(2);
    expect(html).not.toContain('data-layer="labels"');
  });
});
