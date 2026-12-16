"use client";
/** Hook behind the table: what is typed but not saved, the cells with a typing problem, and the rule messages the server refused a save with. */
import type { MeasurementField, WorkshopSizeChart } from "@tafsila/schemas";
import { useState } from "react";
import type { ApiIssue } from "@/shared/api";
import { editCell, without, type CellError } from "../model/chart-grid";
import type { CellEditing, CommitSizes } from "../model/chart-types";

/**
 * Prepares the editing state of one chart.
 *
 * @param chart - The chart on screen.
 * @param onCommit - Saves a changed chart.
 * @returns The state and its two actions.
 */
export function useCellEditing(chart: WorkshopSizeChart, onCommit: CommitSizes): CellEditing {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, CellError>>({});
  const [issues, setIssues] = useState<readonly ApiIssue[]>([]);
  /**
   * Saves one cell when its text is valid and changed; keeps the problem or the draft otherwise.
   *
   * @param size - Size label.
   * @param field - Measurement name.
   * @param text - Typed centimetres.
   */
  const commit = async (size: string, field: MeasurementField, text: string): Promise<void> => {
    const key = `${size}.${field}`;
    const result = editCell(chart.sizes, size, field, text);
    if (result.kind === "error") {
      setErrors((old) => ({ ...old, [key]: result.error }));
      return;
    }
    setErrors((old) => without(old, key));
    if (result.kind === "unchanged") {
      setDrafts((old) => without(old, key));
      return;
    }
    const refused = await onCommit(result.sizes);
    setIssues(refused ?? []);
    if (refused === null) setDrafts((old) => without(old, key));
  };
  return {
    drafts,
    errors,
    issues,
    setDraft: (key, text) => setDrafts((old) => ({ ...old, [key]: text })),
    commit,
  };
}
