/** What travels between the page, the reader and the document builder during an import (issue #551). Plain data only. */
import type { Path, PatternDocument } from "@tafsila/schemas";

/** The size attributes of the root element, as written. */
export interface SvgRoot {
  /** `width`. */
  readonly width?: string;
  /** `height`. */
  readonly height?: string;
  /** `viewBox`. */
  readonly viewBox?: string;
  /** `preserveAspectRatio`. */
  readonly preserveAspectRatio?: string;
}

/** A group of the file, reduced to what places its shapes. */
export interface SvgGroup {
  /** Index of the group around it, which comes earlier in the list; -1 for none. */
  readonly parent: number;
  /** `transform`, as written. */
  readonly transform?: string;
}

/** The elements that draw a line. */
export type SvgShapeTag = "path" | "polygon" | "polyline" | "line" | "rect" | "circle" | "ellipse";

/** One shape of the file. */
export interface SvgShape {
  /** Which element. */
  readonly tag: SvgShapeTag;
  /** Index of its group; -1 for none. */
  readonly group: number;
  /** `transform`, as written. */
  readonly transform?: string;
  /** The attributes that describe its form, as written. */
  readonly attributes: Readonly<Partial<Record<string, string>>>;
  /** Its id, to know the files we exported ourselves. */
  readonly id?: string;
  /** The cleaned name it carries. */
  readonly name?: string;
}

/** An SVG file as plain data: all that ever leaves the page's parser. */
export interface SvgFileData {
  /** The root. */
  readonly root: SvgRoot;
  /** The groups, each after the one around it. */
  readonly groups: readonly SvgGroup[];
  /** The shapes in drawing order. */
  readonly shapes: readonly SvgShape[];
  /** Elements with content we do not read. */
  readonly leftOut: Pick<LeftOut, "texts" | "images" | "copies" | "styles">;
}

/** What of the file is not imported, so the page can say it. */
export interface LeftOut {
  /** Open, small and inner lines: darts, notches, folds, pockets. */
  readonly lines: number;
  /** Texts. */
  readonly texts: number;
  /** Pictures. */
  readonly images: number;
  /** `use` elements and drawings inside the drawing: copies and embedded parts. */
  readonly copies: number;
  /** Style sheets that may hide, move or reshape something. They are not applied, so the drawing may look different. */
  readonly styles: number;
  /** Shapes whose numbers or transform cannot be read exactly. */
  readonly unreadable: number;
}

/** A line of a drawing, in mm. */
export interface DrawnLine {
  /** The line. */
  readonly path: Path;
  /** Whether it ends where it starts. */
  readonly isClosed: boolean;
  /** The name it carries. */
  readonly name?: string;
}

/** A closed line that can become a piece. */
export interface PieceOutline {
  /** Id within this import. */
  readonly id: string;
  /** The name from the file. */
  readonly name?: string;
  /** The line, or the outer one of two; mm at the size the file states. */
  readonly outline: Path;
  /** The inner line, when the piece has two. */
  readonly inner?: Path;
  /** Width of the outline, mm. */
  readonly widthMm: number;
  /** Height of the outline, mm. */
  readonly heightMm: number;
  /** A rectangle as large as the page: probably not a piece. */
  readonly isPageFrame: boolean;
}

/** What the reader found in a file. */
export interface ImportedDrawing {
  /** The mm of one unit of the file, across. */
  readonly unitMm: number;
  /** Whether the file states its size in a real unit; if not, the user must confirm it. */
  readonly isSizeKnown: boolean;
  /** Whether we exported the file: its stitch lines are marked, so there is no question which line it is. */
  readonly isOwnFile: boolean;
  /** The possible pieces, in file order. */
  readonly pieces: readonly PieceOutline[];
  /** What is not imported. */
  readonly leftOut: LeftOut;
}

/** What the user says the lines are: the stitch line, or the cut line with an allowance inside. */
export type AllowanceAnswer =
  | { readonly kind: "without" }
  | {
      readonly kind: "with";
      /** The allowance the line holds, mm. */
      readonly mm: number;
    };

/** The answers of the user. */
export interface ImportChoice {
  /** Title of the new document. */
  readonly title: string;
  /** The mm of one unit of the file, as the reader found it. */
  readonly unitMm: number;
  /** The right size divided by the size the file states. */
  readonly correction: number;
  /** Which line the file holds. */
  readonly allowance: AllowanceAnswer;
  /** The chosen pieces. */
  readonly pieces: readonly Pick<PieceOutline, "id" | "name" | "outline" | "inner">[];
}

/** Why a piece is left out: no stitch line fits inside, or the cut line would not be the one of the file. */
export type RefusedReason = "NO_STITCH_LINE" | "CUT_LINE_MOVED";

/** A piece that is not in the document. */
export interface RefusedPiece {
  /** Id of the outline. */
  readonly id: string;
  /** Why. */
  readonly reason: RefusedReason;
}

/** The new document and what could not be made. */
export interface MadeImport {
  /** The document with the pieces that could be made; null when there is none. */
  readonly document: PatternDocument | null;
  /** The other pieces. */
  readonly refused: readonly RefusedPiece[];
}
