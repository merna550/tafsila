"use client";
/** Dialog that imports clients from the phone's contacts or a CSV file: pick, see what is new, select, import (FR-WS-04). */
import { MAX_IMPORT_ROWS } from "@tafsila/schemas";
import { Button, Dialog, Spinner } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ContactPicker, ImportFlow } from "../model/client-import";
import { ImportResults } from "./ImportResults";
import { ImportSources } from "./ImportSources";

/** Props for {@link ImportClientsDialog}. */
interface ImportClientsDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** State of the import. */
  readonly flow: ImportFlow;
  /** The contacts picker. */
  readonly picker: ContactPicker;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the dialog.
 *
 * @param props - Open state, change handler, flow, picker and direction.
 * @returns The dialog.
 */
export function ImportClientsDialog({
  open,
  onOpenChange,
  flow,
  picker,
  dir,
}: Readonly<ImportClientsDialogProps>): ReactElement {
  const t = useTranslations("clients.import");
  /**
   * Starts again whenever the dialog closes.
   *
   * @param next - The new open state.
   */
  function close(next: boolean): void {
    if (!next) flow.reset();
    onOpenChange(next);
  }
  const count = flow.selected.size;
  const overLimit = flow.remaining !== null && count > flow.remaining;
  return (
    <Dialog
      open={open}
      onOpenChange={close}
      dir={dir}
      title={t("title")}
      description={t("description")}
      closeLabel={t("close")}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">{t("selected", { count })}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => close(false)}>
              {t("cancel")}
            </Button>
            <Button onClick={() => void flow.run()} disabled={count === 0 || overLimit || flow.pending}>
              {t("confirm", { count })}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <ImportSources onRows={(read) => void flow.load(read)} picker={picker} dir={dir} />
        {flow.tooMany ? (
          <p role="alert" className="m-0 text-sm text-danger">
            {t("tooMany", { max: MAX_IMPORT_ROWS })}
          </p>
        ) : null}
        {flow.pending ? <Spinner label={t("checking")} /> : null}
        {flow.lines.length > 0 ? <ImportResults flow={flow} remainingLimit={overLimit} /> : null}
      </div>
    </Dialog>
  );
}
