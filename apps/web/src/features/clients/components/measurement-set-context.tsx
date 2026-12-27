"use client";
/** Tells the action slot of a measurement set card which set it sits in: slots are fixed elements and cannot know (issue #506). */
import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import type { MeasurementSetView } from "../model/client-view";

/** The set a card shows. */
export type MeasurementSetContextValue = Pick<MeasurementSetView, "id" | "label" | "when">;

/** The context; null outside a card. */
const MeasurementSetContext = createContext<MeasurementSetContextValue | null>(null);

/**
 * Provides the set to the slot rendered inside a card.
 *
 * @param props - Component props.
 * @param props.set - The set of the card.
 * @param props.children - The slot.
 * @returns The provider.
 */
export function MeasurementSetProvider({
  set,
  children,
}: Readonly<{ set: MeasurementSetContextValue; children: ReactNode }>): ReactElement {
  return <MeasurementSetContext.Provider value={set}>{children}</MeasurementSetContext.Provider>;
}

/**
 * Reads the set of the card the slot sits in.
 *
 * @returns The set's id, label and age.
 * @throws {Error} When used outside a measurement set card.
 */
export function useCardMeasurementSet(): MeasurementSetContextValue {
  const set = useContext(MeasurementSetContext);
  if (set === null) throw new Error("useCardMeasurementSet needs a measurement set card around it");
  return set;
}
