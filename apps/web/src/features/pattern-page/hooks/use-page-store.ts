"use client";
/** The pattern page's own store (Zustand): the options being edited and the version they started from. */
import type { PatternOptionsValue } from "@/features/pattern-options";
import { create } from "zustand";
import type { BaseVersion } from "../model/save-state";

/** A URL request laid over a design that is being loaded (issue #506). */
export interface AppliedRequest {
  /** Names the request, so the same one is applied once. */
  readonly key: string;
  /** The options the saved version gives; the edited options differ from them, so the page shows "unsaved". */
  readonly baseline: PatternOptionsValue;
  /** True when the asked-for measurement set was not found and another was used. */
  readonly setNotFound: boolean;
}

/** The options, their baseline and the base version of one design. */
export interface PageState {
  /** The design the state belongs to, or null before loading. */
  readonly designId: string | null;
  /** The options being edited. */
  readonly options: PatternOptionsValue | null;
  /** The options as loaded or last saved; dirty means `options` differs. */
  readonly baseline: PatternOptionsValue | null;
  /** The version the page started from or last saved. */
  readonly baseVersion: BaseVersion | null;
  /** The key of the URL request already applied, or null. */
  readonly requestKey: string | null;
  /** True while the page shows that the requested measurement set was not found. */
  readonly setNotFound: boolean;
  /**
   * Starts a design. The same design already in memory keeps its edits, unless a request with a new key arrives:
   * that replaces the options and keeps the saved version as the baseline.
   */
  readonly load: (
    designId: string,
    options: PatternOptionsValue,
    baseVersion: BaseVersion | null,
    applied?: AppliedRequest,
  ) => void;
  /** Forgets the applied request, so the same request can be applied again (the generate dialog calls it). */
  readonly clearRequest: () => void;
  /** Replaces the edited options. */
  readonly setOptions: (options: PatternOptionsValue) => void;
  /** Replaces the options and their baseline with a restored version's, and records it as the base version. */
  readonly replace: (options: PatternOptionsValue, baseVersion: BaseVersion) => void;
  /** Makes the edited options the baseline and records the saved version. */
  readonly markSaved: (baseVersion: BaseVersion) => void;
}

/**
 * Tells whether a loaded design keeps what it holds: the same design in memory keeps its edits unless a request with a new key arrives.
 *
 * @param state - The store.
 * @param designId - The design being loaded.
 * @param applied - The request, if any.
 * @returns True to keep the state as it is.
 */
function keepsState(state: PageState, designId: string, applied: AppliedRequest | undefined): boolean {
  const inMemory = state.designId === designId && state.options !== null;
  return inMemory && (applied === undefined || applied.key === state.requestKey);
}

/** The store hook. */
export const usePageStore = create<PageState>((set, get) => ({
  designId: null,
  options: null,
  baseline: null,
  baseVersion: null,
  requestKey: null,
  setNotFound: false,
  load: (designId, options, baseVersion, applied) => {
    if (keepsState(get(), designId, applied)) return;
    set({
      designId,
      options,
      baseline: applied?.baseline ?? options,
      baseVersion,
      requestKey: applied?.key ?? null,
      setNotFound: applied?.setNotFound ?? false,
    });
  },
  clearRequest: () => set({ requestKey: null }),
  setOptions: (options) =>
    set((state) => ({
      options,
      setNotFound: state.setNotFound && options.measurementSetId === state.options?.measurementSetId,
    })),
  replace: (options, baseVersion) => set({ options, baseline: options, baseVersion }),
  markSaved: (baseVersion) => set((state) => ({ baseline: state.options, baseVersion })),
}));
