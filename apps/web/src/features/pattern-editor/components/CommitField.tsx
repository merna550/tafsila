"use client";
/** A text field of the panels that applies its value once: Enter or leaving it applies, Escape puts the old value back. */
import { FormField, Input } from "@tafsila/ui";
import { useState, type ComponentProps, type KeyboardEvent, type ReactElement } from "react";

/** A text that was read: its value, or what is wrong with it. */
export type ReadText<T> = { readonly value: T } | { readonly error: string };

/** Props of {@link CommitField}. */
interface CommitFieldProps<T> extends Pick<ComponentProps<typeof Input>, "dir" | "inputMode" | "maxLength"> {
  /** The label with its unit. */
  readonly label: string;
  /** The value as text. */
  readonly shown: string;
  /** Reads what was typed. */
  readonly read: (text: string) => ReadText<T>;
  /** Applies a new value. */
  readonly onCommit: (value: T) => void;
  /** Name for the browser tests. */
  readonly testId: string;
}

/**
 * Renders the field. While nobody types it follows the drawing.
 *
 * @param props - Label, value and how to read it.
 * @returns The field.
 */
export function CommitField<T>({
  label,
  shown,
  read,
  onCommit,
  testId,
  ...input
}: Readonly<CommitFieldProps<T>>): ReactElement {
  const [text, setText] = useState<string | null>(null);
  const typed = text === null ? null : read(text);
  /** Applies a good text; a wrong one stays with its message. */
  function commit(): void {
    if (!typed || "error" in typed) return;
    if (text !== shown) onCommit(typed.value);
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
    <FormField label={label} error={typed && "error" in typed ? typed.error : undefined}>
      {(control) => (
        <Input
          {...control}
          {...input}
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
