/**
 * Undo and redo (FR-EDIT-03). A step keeps the document before and after it; unchanged pieces are shared, so a step is
 * small and undoing is only a change of reference.
 */
import type { PatternDocument } from "@tafsila/schemas";
import { applyCommand, type EditorCommand } from "./commands";

/** Undo steps kept; older ones are dropped. */
export const HISTORY_LIMIT = 200;

/** One step of the history. */
export interface HistoryEntry {
  /** What was done. */
  readonly command: EditorCommand;
  /** The document before it. */
  readonly before: PatternDocument;
  /** The document after it. */
  readonly after: PatternDocument;
}

/** A document with its undo and redo steps. */
export interface EditorHistory {
  /** The document on screen. */
  readonly present: PatternDocument;
  /** Steps to undo, oldest first. */
  readonly past: readonly HistoryEntry[];
  /** Steps to redo, nearest first. */
  readonly future: readonly HistoryEntry[];
}

/**
 * Starts a history.
 *
 * @param doc - The first document.
 * @returns A history with nothing to undo.
 */
export function createHistory(doc: PatternDocument): EditorHistory {
  return { present: doc, past: [], future: [] };
}

/**
 * Runs a command and records it; the steps that could be redone are dropped.
 *
 * @param history - Current history.
 * @param command - The command.
 * @returns The new history; the same object when the command changed nothing.
 */
export function execute(history: EditorHistory, command: EditorCommand): EditorHistory {
  const before = history.present;
  const after = applyCommand(before, command);
  if (after === before) return history;
  const past = [...history.past, { command, before, after }].slice(-HISTORY_LIMIT);
  return { present: after, past, future: [] };
}

/**
 * Goes back one step.
 *
 * @param history - Current history.
 * @returns The new history; the same object when there is nothing to undo.
 */
export function undo(history: EditorHistory): EditorHistory {
  const entry = history.past.at(-1);
  if (!entry) return history;
  return { present: entry.before, past: history.past.slice(0, -1), future: [entry, ...history.future] };
}

/**
 * Goes forward one step.
 *
 * @param history - Current history.
 * @returns The new history; the same object when there is nothing to redo.
 */
export function redo(history: EditorHistory): EditorHistory {
  const [entry, ...future] = history.future;
  if (!entry) return history;
  return { present: entry.after, past: [...history.past, entry], future };
}
