"use client";
/** The editable rows of the fitting screen: kept in the browser while typing and saved to the API a moment after the last change, so the preview always matches the rows. */
import type { FitCorrectionsResponse, MeasurementField } from "@tafsila/schemas";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { rowsFromServer, signature, stepRow, toInputs, type DraftRow } from "../model/fit-draft";
import { useSaveFitCorrections } from "./use-fit-corrections";

/** Milliseconds of quiet before the rows are saved. */
const SAVE_DELAY_MS = 500;

/** What {@link useFitDraft} gives the screen. */
export interface FitDraft {
  /** The rows to show. */
  readonly rows: readonly DraftRow[];
  /** True while there are changes not saved yet or a save is running. */
  readonly unsaved: boolean;
  /** Moves a row by one step. */
  readonly step: (key: MeasurementField, direction: 1 | -1) => void;
  /** Changes a row's note. */
  readonly setNote: (key: MeasurementField, note: string) => void;
  /** Adds an empty row for a measurement. */
  readonly add: (key: MeasurementField) => void;
  /** Saves now when something is unsaved; resolves once the server holds the rows. */
  readonly flush: () => Promise<boolean>;
  /** Drops the local rows so the screen shows what the server holds (after an apply). */
  readonly reset: () => void;
}

/**
 * Keeps the draft rows and saves them after a pause.
 *
 * @param orderId - Order id.
 * @param server - The corrections the server holds.
 * @returns The rows and their handlers.
 */
export function useFitDraft(orderId: string, server: FitCorrectionsResponse): FitDraft {
  const save = useSaveFitCorrections(orderId);
  const handleError = useApiErrorHandler();
  const [local, setLocal] = useState<readonly DraftRow[] | null>(null);
  const rows = useMemo(() => local ?? rowsFromServer(server.corrections), [local, server.corrections]);
  const saved = useMemo(() => signature(toInputs(rowsFromServer(server.corrections))), [server.corrections]);
  const wanted = signature(toInputs(rows));
  const latest = useRef({ rows, wanted, saved });
  latest.current = { rows, wanted, saved };

  /**
   * Sends the rows when they differ from the server; drops the local copy when nothing is left to show but the server's rows.
   *
   * @returns True when the server holds the rows afterwards.
   */
  const flush = async (): Promise<boolean> => {
    const { rows: current, wanted: want, saved: stored } = latest.current;
    if (want === stored) return true;
    try {
      await save.mutateAsync(toInputs(current));
      setLocal((now) =>
        now !== null && now.every((r) => r.deltaMm !== 0) && signature(toInputs(now)) === want ? null : now,
      );
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  };

  useEffect(() => {
    if (wanted === saved || save.isPending) return undefined;
    const timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [wanted, saved, save.isPending]);

  /**
   * Replaces one row.
   *
   * @param key - Measurement key.
   * @param change - Makes the new row from the old one.
   * @returns Nothing.
   */
  const change = (key: MeasurementField, change: (row: DraftRow) => DraftRow): void =>
    setLocal(rows.map((row) => (row.key === key ? change(row) : row)));

  return {
    rows,
    unsaved: wanted !== saved || save.isPending,
    step: (key, direction) => change(key, (row) => stepRow(row, direction)),
    setNote: (key, note) => change(key, (row) => ({ ...row, note })),
    add: (key) => setLocal([...rows, { key, deltaMm: 0, note: "" }]),
    flush,
    reset: () => setLocal(null),
  };
}
