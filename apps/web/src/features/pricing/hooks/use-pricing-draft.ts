"use client";
/** The editable state of the pricing screen: cost lines, margin and rounding, kept in the browser until saved. */
import { MAX_MARGIN_PERCENT, type OrderQuote, type QuoteLineInput } from "@tafsila/schemas";
import { useMemo, useState } from "react";
import {
  clampMargin,
  draftFromQuote,
  emptyLine,
  linesFromTemplate,
  priceDraft,
  type DraftLine,
  type DraftPrice,
  type InputKind,
  type PricingDraft,
} from "../model/pricing-draft";

/** What {@link usePricingDraft} gives the screen. */
export interface PricingDraftState {
  /** The draft. */
  readonly draft: PricingDraft;
  /** The price it makes, or null while a line is not a valid amount. */
  readonly price: DraftPrice | null;
  /** Changes one field of one line. */
  readonly setLine: (id: string, patch: Partial<Pick<DraftLine, "label" | "quantity" | "unit">>) => void;
  /** Adds an empty line of a kind. */
  readonly addLine: (kind: InputKind) => void;
  /** Removes a line. */
  readonly removeLine: (id: string) => void;
  /** Sets the margin (clamped to what the API accepts). */
  readonly setMargin: (percent: number) => void;
  /** Turns the rounding to 50 EGP on or off. */
  readonly setRounded: (rounded: boolean) => void;
  /** Replaces lines and margin with a template's. */
  readonly applyTemplate: (lines: readonly QuoteLineInput[], margin: number) => void;
}

/**
 * Keeps the draft, starting from the loaded quote.
 *
 * @param quote - The quote the screen loaded; later refetches do not overwrite what is being typed.
 * @returns The draft, its price and the handlers.
 */
export function usePricingDraft(quote: OrderQuote): PricingDraftState {
  const [draft, setDraft] = useState<PricingDraft>(() => draftFromQuote(quote));
  const price = useMemo(() => priceDraft(draft, quote.overheadPercent), [draft, quote.overheadPercent]);
  return {
    draft,
    price,
    setLine: (id, patch) =>
      setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
    addLine: (kind) => setDraft((d) => ({ ...d, lines: [...d.lines, emptyLine(kind)] })),
    removeLine: (id) => setDraft((d) => ({ ...d, lines: d.lines.filter((l) => l.id !== id) })),
    setMargin: (percent) => setDraft((d) => ({ ...d, margin: clampMargin(percent, MAX_MARGIN_PERCENT) })),
    setRounded: (rounded) => setDraft((d) => ({ ...d, rounded })),
    applyTemplate: (lines, margin) =>
      setDraft((d) => ({
        ...d,
        lines: linesFromTemplate(lines),
        margin: clampMargin(margin, MAX_MARGIN_PERCENT),
      })),
  };
}
