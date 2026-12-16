"use client";
/** Hook behind the stock dialogs' save: runs the call, keeps a server refusal (such as "not enough in stock") to show inside the dialog, and sends other failures to the shared handler. */
import { useLocale } from "next-intl";
import { useState } from "react";
import { ApiError, type Locale } from "@/shared/api";
import { useApiErrorHandler } from "@/shared/error-display";

/** What a dialog reads. */
export interface StockSubmit {
  /** The server's refusal in the page language, or null. */
  readonly problem: string | null;
  /** Forgets the refusal (when the person edits a field). */
  readonly clear: () => void;
  /** Runs the call; resolves true when it succeeded. */
  readonly run: (call: () => Promise<unknown>) => Promise<boolean>;
}

/** Kinds of failure the person can fix herself (a refusal such as 409 "not enough in stock" has kind "unknown"). */
const REFUSAL_KINDS: readonly string[] = ["validation", "not-found", "unknown"];

/**
 * Tells whether an error is a refusal to show inside the dialog rather than a failure for the shared handler.
 *
 * @param error - The thrown value.
 * @returns True for an API refusal the person can act on.
 */
function isRefusal(error: unknown): error is ApiError {
  return error instanceof ApiError && REFUSAL_KINDS.includes(error.kind);
}

/**
 * Wires a dialog's save to the error rules (ADR-030): refusals inline, everything else a toast or a redirect.
 *
 * @returns The refusal text and the runner.
 */
export function useStockSubmit(): StockSubmit {
  const locale = useLocale() as Locale;
  const handleError = useApiErrorHandler();
  const [problem, setProblem] = useState<string | null>(null);
  return {
    problem,
    clear: () => setProblem(null),
    run: async (call) => {
      try {
        await call();
        return true;
      } catch (error) {
        if (isRefusal(error)) setProblem(error.localizedMessage(locale));
        else handleError(error, "action");
        return false;
      }
    },
  };
}
