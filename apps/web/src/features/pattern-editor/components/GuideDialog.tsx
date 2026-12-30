"use client";
/** Asks for the direction and place of a new guide, for a keyboard and for a phone, which has no rulers (FR-EDIT-06). */
import type { DocumentGuide } from "@tafsila/schemas";
import { Button, Dialog, FormField, Input, SegmentedControl } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type SubmitEvent, type ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { parseCm } from "../model/cm-input";

/** Props of {@link GuideDialog}. */
interface GuideDialogProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
  /** Adds the guide. */
  readonly onAdd: (guide: Omit<DocumentGuide, "id">) => void;
}

/**
 * Renders the dialog.
 *
 * @param props - The open state and what adds the guide.
 * @returns The dialog.
 */
export function GuideDialog({ onAdd, ...state }: Readonly<GuideDialogProps>): ReactElement {
  const t = useTranslations("patternEditor.guides");
  const draw = useTranslations("patternEditor.draw");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [axis, setAxis] = useState<DocumentGuide["axis"]>("x");
  const [text, setText] = useState("");
  const [isTried, setIsTried] = useState(false);
  const atMm = parseCm(text);
  /**
   * Adds the guide and closes.
   *
   * @param e - The submit event.
   * @returns Nothing.
   */
  function submit(e: SubmitEvent): void {
    e.preventDefault();
    if (atMm === null) return setIsTried(true);
    onAdd({ axis, atMm });
    setText("");
    setIsTried(false);
    state.onOpenChange(false);
  }
  return (
    <Dialog
      {...state}
      dir={dir}
      title={t("dialogTitle")}
      description={t("dialogText")}
      closeLabel={t("close")}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <SegmentedControl
          label={t("axis")}
          value={axis}
          onChange={setAxis}
          options={[
            { value: "x", label: t("uprightShort") },
            { value: "y", label: t("levelShort") },
          ]}
        />
        <FormField label={t("place")} error={isTried && atMm === null ? draw("needsNumber") : undefined}>
          {(control) => (
            <Input
              {...control}
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
              data-testid="guide-place"
            />
          )}
        </FormField>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => state.onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" data-testid="guide-add">
            {t("add")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
