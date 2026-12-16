"use client";
/** "I have a note": a small text box that opens under the button, up to 500 characters. */
import { MAX_APPROVAL_NOTE } from "@tafsila/schemas";
import { Button, FormField, Textarea } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";

/** Props for {@link NoteForm}. */
export interface NoteFormProps {
  /** Sends the text. */
  readonly onSend: (text: string) => void;
  /** Whether a send is under way. */
  readonly pending: boolean;
  /** Whether the last send failed. */
  readonly failed: boolean;
}

/**
 * Renders the note box with its send button.
 *
 * @param props - The send action and its state.
 * @returns The form.
 */
export function NoteForm({ onSend, pending, failed }: Readonly<NoteFormProps>): ReactElement {
  const t = useTranslations("clientApproval.note");
  const [text, setText] = useState("");
  const trimmed = text.trim();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed && !pending) onSend(trimmed);
      }}
    >
      <FormField
        label={t("label")}
        hint={t("hint", { max: MAX_APPROVAL_NOTE })}
        error={failed ? t("failed") : undefined}
      >
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            maxLength={MAX_APPROVAL_NOTE}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
      </FormField>
      <Button type="submit" variant="secondary" disabled={!trimmed || pending}>
        {pending ? t("sending") : t("send")}
      </Button>
    </form>
  );
}
