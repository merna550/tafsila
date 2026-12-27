"use client";
/** The "pattern with these measurements" dialog: choose one of my designs, ease and seam allowance, see the real pieces, then open (issue #506). */
import { Button, Dialog } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useGenerateForm } from "./hooks/use-generate-form";
import { ChosenOptions } from "./components/ChosenOptions";
import { DesignChoice } from "./components/DesignChoice";
import { QuickPreview } from "./components/QuickPreview";

/** Props for {@link GeneratePatternDialog}. */
export interface GeneratePatternDialogProps {
  /** The client. */
  readonly clientId: string;
  /** The measurement set the action sits in. */
  readonly setId: string;
  /** Label of that set. */
  readonly setLabel: string;
  /** How long ago the set was saved. */
  readonly setWhen: string;
  /** Called when the dialog asks to close. */
  readonly onClose: () => void;
}

/**
 * Renders the dialog. It writes nothing: "generate and open" goes to the pattern page, where saving stays explicit.
 *
 * @param props - Client, set and the close handler.
 * @returns The open dialog.
 */
export function GeneratePatternDialog({
  clientId,
  setId,
  setLabel,
  setWhen,
  onClose,
}: Readonly<GeneratePatternDialogProps>): ReactElement {
  const t = useTranslations("generatePattern");
  const locale = useLocale() as AppLocale;
  const form = useGenerateForm(clientId, setId);
  const title = form.clientName === undefined ? t("titleNoName") : t("title", { name: form.clientName });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width="extra-wide"
      dir={DIRECTION[locale]}
      title={title}
      description={t("description", { label: setLabel, when: setWhen })}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button onClick={form.submit} disabled={!form.canSubmit}>
            {t("submit")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <DesignChoice clientId={clientId} value={form.designId} onChange={form.pickDesign} />
          {form.designId === null ? null : (
            <ChosenOptions
              options={form.options}
              failed={form.detailFailed}
              onEase={form.setEase}
              onSeam={form.setSeam}
              onResetSeam={form.resetAllSeam}
            />
          )}
        </div>
        <div className="lg:w-80 lg:shrink-0">
          <QuickPreview chosen={form.designId !== null} preview={form.preview} />
        </div>
      </div>
    </Dialog>
  );
}
