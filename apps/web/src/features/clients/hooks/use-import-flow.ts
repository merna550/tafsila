"use client";
/** State of the import dialog: the rows read, the dry-run verdict per row, her selection, and the final import. */
import type { ImportClientRow, ImportClientsResult } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import {
  sendable,
  type CsvRows,
  type ImportCandidate,
  type ImportFlow,
  type ImportLine,
} from "../model/client-import";
import { useImportClients } from "./use-client-mutations";

/**
 * Joins the candidates with the dry-run result; rows without a phone never went to the server.
 *
 * @param rows - The candidates.
 * @param positions - Which candidates were sent.
 * @param result - Dry-run result.
 * @returns One line per candidate.
 */
function toLines(
  rows: readonly ImportCandidate[],
  positions: readonly number[],
  result: ImportClientsResult,
): ImportLine[] {
  const byPosition = new Map(positions.map((position, i) => [position, result.rows[i]]));
  return rows.map((row, index) => {
    const verdict = byPosition.get(index);
    return { index, row, status: verdict?.status ?? "invalid_phone", phone: verdict?.phone ?? null };
  });
}

/** What a dry run of no rows answers (nothing to ask the server). */
const NO_ROWS: ImportClientsResult = { rows: [], createdCount: 0, skippedCount: 0, remaining: null };

/**
 * The request rows of the selected lines.
 *
 * @param lines - All lines.
 * @param selected - Positions that are selected.
 * @returns Rows for the real import.
 */
function selectedRows(lines: readonly ImportLine[], selected: ReadonlySet<number>): ImportClientRow[] {
  return lines
    .filter((line) => selected.has(line.index))
    .map(({ row }) => ({ name: row.name, phone: row.phone, ...(row.area ? { area: row.area } : {}) }));
}

/**
 * Drives the two-step import: dry run when rows arrive, real run on confirm.
 *
 * @param onDone - Called after a real import succeeded.
 * @returns State and actions for the dialog.
 */
export function useImportFlow(onDone: () => void): ImportFlow {
  const t = useTranslations("clients.import");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const mutation = useImportClients();
  const [lines, setLines] = useState<readonly ImportLine[]>([]);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [remaining, setRemaining] = useState<number | null>(null);
  const [tooMany, setTooMany] = useState(false);
  const load = useCallback(
    async ({ rows, tooMany: many }: CsvRows) => {
      setTooMany(many);
      const { rows: body, positions } = sendable(rows);
      try {
        const result = body.length ? await mutation.mutateAsync({ clients: body, dryRun: true }) : NO_ROWS;
        const next = toLines(rows, positions, result);
        setLines(next);
        setRemaining(result.remaining);
        setSelected(new Set(next.filter((line) => line.status === "new").map((line) => line.index)));
      } catch (error) {
        handleError(error, "action");
      }
    },
    [handleError, mutation],
  );
  const run = useCallback(async () => {
    try {
      const result = await mutation.mutateAsync({ clients: selectedRows(lines, selected), dryRun: false });
      showToast({
        title: t("done", { created: result.createdCount, skipped: result.skippedCount }),
        tone: "success",
      });
      onDone();
      return true;
    } catch (error) {
      handleError(error, "action");
      return false;
    }
  }, [handleError, lines, mutation, onDone, selected, showToast, t]);
  const toggle = useCallback((index: number, on: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(index);
      else next.delete(index);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    setLines([]);
    setSelected(new Set());
    setRemaining(null);
    setTooMany(false);
  }, []);
  return useMemo(
    () => ({ lines, selected, toggle, remaining, tooMany, pending: mutation.isPending, load, run, reset }),
    [lines, selected, toggle, remaining, tooMany, mutation.isPending, load, run, reset],
  );
}
