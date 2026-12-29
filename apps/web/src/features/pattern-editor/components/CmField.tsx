"use client";
/** A length field of the property panel: Enter or leaving the field applies it, Escape puts the old value back. */
import { FormField, Input } from "@tafsila/ui";
import { useState, type KeyboardEvent, type ReactElement } from "react";
import { cmText } from "../model/cm-text";
import { parseCm } from "../model/cm-input";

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
 * Renders the field. While nobody types it follows the drawing.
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
  const shown = cmText(mm);
  const [text, setText] = useState<string | null>(null);
  const typed = text === null ? null : parseCm(text);
  /**
   * Says what is wrong with the text.
   *
   * @returns The error, or undefined.
   */
  function errorOf(): string | undefined {
    if (text === null) return undefined;
    if (typed === null) return invalidText;
    return range && (typed < range.min || typed > range.max) ? range.text : undefined;
  }
  const error = errorOf();
  /** Applies a good text; a wrong one stays with its message. */
  function commit(): void {
    if (text === null || error !== undefined || typed === null) return;
    if (text !== shown) onChange(typed);
    setText(null);
  }
  /**
   * Enter applies and Escape cancels.
   *
   * @param e - The key event.
   */
  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") setText(null);
  }
  return (
    <FormField label={label} error={error}>
      {(control) => (
        <Input
          {...control}
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          value={text ?? shown}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
          data-testid={testId}
        />
      )}
    </FormField>
  );
}
