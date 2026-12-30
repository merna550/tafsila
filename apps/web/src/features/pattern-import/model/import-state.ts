/** The answers of the import dialog and what follows from them (FR-EDIT-10, issue #551). Pure: no React, no file. */
import type {
  ImportChoice,
  ImportedDrawing,
  ImportErrorCode,
  PieceOutline,
  RefusedPiece,
  SvgRoot,
} from "@tafsila/pattern-document";
import { mmToCmText, parseOverride } from "@/shared/format";

/** Shortest and longest width of the largest piece, mm: a document can be at most 20 m. */
const WIDTH_LIMIT = { minMm: 10, maxMm: 20_000 } as const;
/** Smallest and largest allowance inside a line, mm. */
const ALLOWANCE_LIMIT = { minMm: 1, maxMm: 100 } as const;
/** The allowance that is shown first when the line has one, cm. */
const USUAL_ALLOWANCE_CM = "1";

/** Units of a real size, as a file writes them. */
const SIZE_UNITS = ["mm", "cm", "in", "pt", "pc", "q"] as const;

/** A unit of a real size. */
export type SizeUnit = (typeof SIZE_UNITS)[number];

/**
 * The unit a file states its size in, to show it. The size itself is worked out by the reader.
 *
 * @param root - Attributes of the root.
 * @returns The unit, or undefined for pixels or none.
 */
export function unitOf({ width, height }: SvgRoot): SizeUnit | undefined {
  const text = (width ?? height ?? "").trim().toLowerCase();
  return SIZE_UNITS.find((unit) => text.endsWith(unit));
}

/** Why a file or the answers cannot be used: a code of the reader, or a file or worker that failed. */
export type ImportProblem = ImportErrorCode | "READ_FAILED";

/** Which line the file holds: the cut line, or the stitch line. */
export type LineAnswer = "with" | "without";

/** What the user answered so far. */
export interface ImportAnswers {
  /** Ids of the pieces to import. */
  readonly chosen: ReadonlySet<string>;
  /** Width of the largest piece as typed, cm. */
  readonly widthCm: string;
  /** Whether she confirmed the pieces and their size; asked only when the file leaves them open. */
  readonly isChecked: boolean;
  /** Which line it is; null until she says it. Never guessed: a wrong one ruins cloth. */
  readonly line: LineAnswer | null;
  /** The allowance inside the line as typed, cm. */
  readonly allowanceCm: string;
  /** Pieces that could not be made with these answers. */
  readonly refused: readonly RefusedPiece[];
  /** Why nothing could be made with these answers. */
  readonly problem: ImportProblem | null;
}

/** A question that still has no usable answer. */
export type OpenQuestion = "pieces" | "width" | "check" | "line" | "allowance";

/**
 * The piece whose width is asked: the largest one that is not the frame of the page.
 *
 * @param drawing - What the reader found; it always has a piece.
 * @returns The piece.
 */
export function largestPiece({ pieces }: ImportedDrawing): PieceOutline {
  const real = pieces.filter((piece) => !piece.isPageFrame);
  return (real.length > 0 ? real : pieces).reduce((a, b) =>
    b.widthMm * b.heightMm > a.widthMm * a.heightMm ? b : a,
  );
}

/**
 * The answers before she says anything: every piece but a page frame, the size of the file, and no line.
 *
 * @param drawing - What the reader found.
 * @returns The answers.
 */
export function firstAnswers(drawing: ImportedDrawing): ImportAnswers {
  return {
    chosen: new Set(drawing.pieces.filter((piece) => !piece.isPageFrame).map((piece) => piece.id)),
    widthCm: mmToCmText(largestPiece(drawing).widthMm),
    isChecked: false,
    line: null,
    allowanceCm: USUAL_ALLOWANCE_CM,
    refused: [],
    problem: null,
  };
}

/** Answers that change what can be made. */
type Changed = Partial<Pick<ImportAnswers, "widthCm" | "line" | "allowanceCm">>;

/**
 * Takes another size, line or allowance. Pieces that could not be made before are chosen again, and a new size must be
 * confirmed again.
 *
 * @param answers - The answers so far.
 * @param changed - The new ones.
 * @returns All answers.
 */
export function withChange(answers: ImportAnswers, changed: Changed): ImportAnswers {
  return {
    ...answers,
    ...changed,
    isChecked: changed.widthCm === undefined && answers.isChecked,
    chosen: new Set([...answers.chosen, ...answers.refused.map((piece) => piece.id)]),
    refused: [],
    problem: null,
  };
}

/**
 * Chooses a piece, or leaves it out.
 *
 * @param answers - The answers so far.
 * @param id - The piece.
 * @param isChosen - Whether it is imported.
 * @returns All answers.
 */
export function withPiece(answers: ImportAnswers, id: string, isChosen: boolean): ImportAnswers {
  const chosen = new Set(answers.chosen);
  if (isChosen) chosen.add(id);
  else chosen.delete(id);
  return { ...answers, chosen, refused: answers.refused.filter((piece) => piece.id !== id), problem: null };
}

/**
 * Takes the pieces out that could not be made, so nothing is imported before she has seen which ones.
 *
 * @param answers - The answers.
 * @param refused - The pieces.
 * @returns All answers.
 */
export function withRefused(answers: ImportAnswers, refused: readonly RefusedPiece[]): ImportAnswers {
  const ids = new Set(refused.map((piece) => piece.id));
  return { ...answers, chosen: new Set([...answers.chosen].filter((id) => !ids.has(id))), refused };
}

/**
 * The right size divided by the size the file states.
 *
 * @param drawing - What the reader found.
 * @param widthCm - The width as typed.
 * @returns The factor, exactly 1 when the text is the one that was shown; null when it is no usable width.
 */
export function correctionOf(drawing: ImportedDrawing, widthCm: string): number | null {
  const { widthMm } = largestPiece(drawing);
  if (widthCm === mmToCmText(widthMm)) return 1;
  const typed = parseOverride(widthCm, WIDTH_LIMIT);
  return typed.kind === "set" ? typed.mm / widthMm : null;
}

/**
 * Reads the allowance.
 *
 * @param allowanceCm - The text.
 * @returns The allowance in mm, or null when it is not usable.
 */
export function allowanceOf(allowanceCm: string): number | null {
  const typed = parseOverride(allowanceCm, ALLOWANCE_LIMIT);
  return typed.kind === "set" ? typed.mm : null;
}

/**
 * The first question, from top to bottom, without a usable answer. The dialog cannot import before it is answered.
 *
 * @param drawing - What the reader found.
 * @param answers - The answers.
 * @returns The question, or null when all is answered.
 */
export function openQuestion(drawing: ImportedDrawing, answers: ImportAnswers): OpenQuestion | null {
  if (answers.chosen.size === 0) return "pieces";
  if (correctionOf(drawing, answers.widthCm) === null) return "width";
  if (!drawing.isSizeKnown && !answers.isChecked) return "check";
  // Our own files name their stitch lines, so the reader knows the line.
  if (drawing.isOwnFile) return null;
  if (answers.line === null) return "line";
  return answers.line === "with" && allowanceOf(answers.allowanceCm) === null ? "allowance" : null;
}

/**
 * What the worker is asked to make.
 *
 * @param title - Title of the new drawing.
 * @param drawing - What the reader found.
 * @param answers - The answers.
 * @returns The choice, or null while a question is open.
 */
export function choiceOf(
  title: string,
  drawing: ImportedDrawing,
  answers: ImportAnswers,
): ImportChoice | null {
  const correction = correctionOf(drawing, answers.widthCm);
  if (openQuestion(drawing, answers) !== null || correction === null) return null;
  const isCutLine = !drawing.isOwnFile && answers.line === "with";
  return {
    title,
    unitMm: drawing.unitMm,
    correction,
    allowance: isCutLine ? { kind: "with", mm: allowanceOf(answers.allowanceCm)! } : { kind: "without" },
    pieces: drawing.pieces.filter((piece) => answers.chosen.has(piece.id)),
  };
}
