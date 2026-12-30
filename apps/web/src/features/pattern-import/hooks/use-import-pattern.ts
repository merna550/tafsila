"use client";
/** Hook that runs one import: the page reads the file, the worker makes the drawing, and it is stored and opened (issue #551). */
import {
  cleanName,
  ImportError,
  type ImportedDrawing,
  type ImportErrorCode,
} from "@tafsila/pattern-document";
import { MAX_TITLE_LENGTH, type PatternDocument } from "@tafsila/schemas";
import { useCallback, useRef, useState } from "react";
import { useCreatePatternDocument } from "@/entities/pattern-document";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRouter } from "@/shared/i18n";
import { useEditorWorker, type EditorClient } from "@/shared/pattern-editor";
import { readSvgFile } from "@/shared/pattern-import";
import {
  choiceOf,
  firstAnswers,
  unitOf,
  withRefused,
  type ImportAnswers,
  type ImportProblem,
  type SizeUnit,
} from "../model/import-state";

/** Name of a file whose own name has nothing to show. */
const NO_NAME = "SVG";

/** A file that was read. */
export interface ReadFile {
  /** Its name, cleaned; the title of the new drawing. */
  readonly name: string;
  /** Its size in bytes. */
  readonly bytes: number;
  /** The unit it states its size in; undefined when it names none. */
  readonly unit: SizeUnit | undefined;
  /** Its pieces. */
  readonly drawing: ImportedDrawing;
}

/** Where the import is. */
export type ImportStep =
  | { readonly kind: "choose" }
  | { readonly kind: "reading" }
  | { readonly kind: "refused"; readonly problem: ImportProblem }
  | { readonly kind: "ready"; readonly file: ReadFile; readonly answers: ImportAnswers };

/** What the dialog reads and calls. */
export interface ImportFlow {
  /** Where the import is. */
  readonly step: ImportStep;
  /** True while the drawing is made and stored. */
  readonly isSaving: boolean;
  /** Reads a file; another one replaces it. */
  readonly choose: (file: File) => void;
  /** Takes new answers. */
  readonly answer: (answers: ImportAnswers) => void;
  /** Makes the drawing, stores it and opens it. */
  readonly submit: () => void;
  /** Starts again; what still runs is ignored. */
  readonly reset: () => void;
}

/** Every step begins here. */
const START: ImportStep = { kind: "choose" };

/** Codes the worker answers with that have a text of their own. */
const WORKER_CODES: ReadonlySet<string> = new Set<ImportErrorCode>([
  "IMPORT_TOO_COMPLEX",
  "IMPORT_NO_PIECES",
  "IMPORT_OUT_OF_RANGE",
  "IMPORT_TIMEOUT",
]);

/**
 * Names what went wrong. Nothing of the file is kept or reported.
 *
 * @param error - What was thrown.
 * @returns The code.
 */
function problemOf(error: unknown): ImportProblem {
  return error instanceof ImportError ? error.code : "READ_FAILED";
}

/**
 * Turns a code of the worker into an error.
 *
 * @param code - The code.
 * @returns The error; a crash has no text of its own.
 */
function workerError(code: string): Error {
  return WORKER_CODES.has(code) ? new ImportError(code as ImportErrorCode) : new Error(code);
}

/**
 * Reads a file on the page and finds its pieces in the worker.
 *
 * @param run - Sends a request to the worker.
 * @param file - The file.
 * @returns What was read.
 * @throws {ImportError} When it is refused.
 */
async function readFile(run: EditorClient["run"], file: File): Promise<ReadFile> {
  const data = await readSvgFile(file);
  const outcome = await run("read-svg", { data });
  if ("stale" in outcome) throw new Error("stale");
  if (!outcome.ok) throw workerError(outcome.error.code);
  return {
    name: cleanName(file.name, MAX_TITLE_LENGTH) ?? NO_NAME,
    bytes: file.size,
    unit: unitOf(data.root),
    drawing: outcome.answer.drawing,
  };
}

/** A drawing that can be stored, or the answers with what stands in the way. */
type Made = { readonly document: PatternDocument } | { readonly answers: ImportAnswers };

/**
 * Makes the drawing in the worker. When a piece cannot be made exactly, nothing is made: she decides first.
 *
 * @param run - Sends a request to the worker.
 * @param step - The file and the answers.
 * @returns The drawing, or the answers with the refused pieces or the problem.
 */
async function make(
  run: EditorClient["run"],
  { file, answers }: Extract<ImportStep, { kind: "ready" }>,
): Promise<Made> {
  const choice = choiceOf(file.name, file.drawing, answers);
  if (!choice) return { answers };
  const outcome = await run("make-import", { choice });
  if ("stale" in outcome) return { answers };
  if (!outcome.ok) return { answers: { ...answers, problem: problemOf(workerError(outcome.error.code)) } };
  const { document, refused } = outcome.answer;
  return document && refused.length === 0 ? { document } : { answers: withRefused(answers, refused) };
}

/**
 * Runs the import of one file at a time.
 *
 * @returns The state and the actions.
 */
export function useImportPattern(): ImportFlow {
  const run = useEditorWorker();
  const router = useRouter();
  const create = useCreatePatternDocument();
  const handleError = useApiErrorHandler();
  const [step, setStep] = useState<ImportStep>(START);
  const [isSaving, setIsSaving] = useState(false);
  /** Counts files and closings, so the answer of an older one changes nothing. */
  const turn = useRef(0);

  const reset = useCallback(() => {
    turn.current += 1;
    setStep(START);
    setIsSaving(false);
  }, []);

  /**
   * Reads a file.
   *
   * @param file - The file.
   */
  const choose = async (file: File): Promise<void> => {
    reset();
    const mine = turn.current;
    setStep({ kind: "reading" });
    const next: ImportStep = await readFile(run, file).then(
      (read) => ({ kind: "ready", file: read, answers: firstAnswers(read.drawing) }),
      (error: unknown) => ({ kind: "refused", problem: problemOf(error) }),
    );
    if (mine === turn.current) setStep(next);
  };

  /**
   * Makes, stores and opens the drawing.
   *
   * @param ready - The file and the answers.
   */
  const save = async (ready: Extract<ImportStep, { kind: "ready" }>): Promise<void> => {
    const mine = turn.current;
    setIsSaving(true);
    try {
      const made = await make(run, ready);
      // Closed meanwhile: nothing is stored.
      if (mine !== turn.current) return;
      if ("answers" in made) {
        setIsSaving(false);
        setStep({ ...ready, answers: made.answers });
        return;
      }
      // The button stays off until the editor has replaced this page, so a second press stores no second drawing.
      const { id } = await create.mutateAsync(made.document);
      if (mine === turn.current) router.push(`/drawings/${id}/edit`);
    } catch (error) {
      if (mine === turn.current) setIsSaving(false);
      handleError(error, "action");
    }
  };

  return {
    step,
    isSaving,
    reset,
    choose: (file) => void choose(file),
    answer: (answers) => setStep((now) => (now.kind === "ready" ? { ...now, answers } : now)),
    submit: () => {
      if (step.kind === "ready" && !isSaving) void save(step);
    },
  };
}
