"use client";
/** A length field of the property panel, in centimetres. */
import type { ReactElement } from "react";
import { parseCm } from "../model/cm-input";
import { cmText } from "../model/cm-text";
import { CommitField, type ReadText } from "./CommitField";

/** Props of {@link CmField}. */
interface CmFieldProps {
  /** The label with its unit. */
  readonly label: string;
  /** The value in mm. */
  readonly mm: number;
  /** Applies a new value. */
  readonly onChange: (mm: number) => void;
  /** Shown when the text is not a number. */
  readonly invalidText: string;
  /** Smallest and largest value, with the text shown outside them. */
  readonly range?: { readonly min: number; readonly max: number; readonly text: string };
  /** Name for the browser tests. */
  readonly testId: string;
}

/**
 * Renders the field.
 *
 * @param props - Label, value and the limits.
 * @returns The field.
 */
export function CmField({
  label,
  mm,
  onChange,
  invalidText,
  range,
  testId,
}: Readonly<CmFieldProps>): ReactElement {
  /**
   * Reads what was typed.
   *
   * @param text - The text.
   * @returns The length in mm, or what is wrong.
   */
  function read(text: string): ReadText<number> {
    const typed = parseCm(text);
    if (typed === null) return { error: invalidText };
    return range && (typed < range.min || typed > range.max) ? { error: range.text } : { value: typed };
  }
  return (
    <CommitField
      label={label}
      shown={cmText(mm)}
      read={read}
      onCommit={onChange}
      dir="ltr"
      inputMode="decimal"
      testId={testId}
    />
  );
}
