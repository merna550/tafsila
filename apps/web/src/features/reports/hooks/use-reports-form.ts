"use client";
/** State of the reports form: kind, client, days, the preset that made them, and the include switches. */
import { REPORT_KINDS, reportKindSchema, type ReportInclude, type ReportKind } from "@tafsila/schemas";
import { useState } from "react";
import { cairoToday } from "@/shared/format";
import { ALL_INCLUDED } from "../model/include";
import { presetRange, type PresetKey } from "../model/periods";

/** What the form holds. */
export interface ReportsFormState {
  /** Chosen kind. */
  readonly kind: ReportKind;
  /** Chosen client id, or empty. */
  readonly clientId: string;
  /** First day, or empty. */
  readonly from: string;
  /** Last day, or empty. */
  readonly to: string;
  /** The preset that produced the days, or null once a day is typed. */
  readonly preset: PresetKey | null;
  /** True when "since the first order" was cut to the longest period. */
  readonly capped: boolean;
  /** The include switches. */
  readonly include: ReportInclude;
}

/** The form and what changes it; every change keeps the rest. */
export interface ReportsForm {
  /** Current values. */
  readonly state: ReportsFormState;
  /** Changes the kind. */
  readonly setKind: (kind: ReportKind) => void;
  /** Changes the client. */
  readonly setClient: (id: string) => void;
  /** Types a day. */
  readonly setDay: (which: "from" | "to", day: string) => void;
  /** Applies a preset, with the day of the first order when it is "since the first order". */
  readonly applyPreset: (preset: PresetKey, firstOrderDay: string | null) => void;
  /** Switches one part on or off. */
  readonly setInclude: (key: keyof ReportInclude, on: boolean) => void;
}

/** Where the screen opens when the link names nothing: this year. */
const DEFAULT_PRESET: PresetKey = "thisYear";

/**
 * Reads the kind a link names (`?kind=`), ignoring anything that is not a kind the API serves.
 *
 * @param text - The query value.
 * @returns The kind, or the statement.
 */
function kindFrom(text: string | undefined): ReportKind {
  const parsed = reportKindSchema.safeParse(text);
  return parsed.success ? parsed.data : REPORT_KINDS[0];
}

/**
 * Holds the form of the screen.
 *
 * @param initialKind - Kind from the link, if any.
 * @param initialClientId - Client from the link, if any (the client page's "period report" opens with her chosen).
 * @returns The state and its changers.
 */
export function useReportsForm(initialKind: string | undefined, initialClientId: string | undefined): ReportsForm {
  const [state, setState] = useState<ReportsFormState>(() => ({
    kind: kindFrom(initialKind),
    clientId: initialClientId ?? "",
    ...presetRange(DEFAULT_PRESET, cairoToday(new Date()), null).range,
    preset: DEFAULT_PRESET,
    capped: false,
    include: ALL_INCLUDED,
  }));
  /**
   * Merges a change into the form.
   *
   * @param change - Fields to change.
   * @returns Nothing.
   */
  const patch = (change: Partial<ReportsFormState>): void => setState((previous) => ({ ...previous, ...change }));
  return {
    state,
    setKind: (kind) => patch({ kind }),
    setClient: (clientId) =>
      patch({ clientId, ...(state.preset === "sinceFirstOrder" ? { preset: null, capped: false } : {}) }),
    setDay: (which, day) => patch({ [which]: day, preset: null, capped: false }),
    applyPreset: (preset, firstOrderDay) => {
      const { range, capped } = presetRange(preset, cairoToday(new Date()), firstOrderDay);
      patch({ ...range, preset, capped });
    },
    setInclude: (key, on) => setState((previous) => ({ ...previous, include: { ...previous.include, [key]: on } })),
  };
}
