"use client";
/** The "import" button of the clients list with its dialog; owns the import flow and the contacts picker. */
import { Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { ImportClientsDialog } from "./components/ImportClientsDialog";
import { useContactPicker } from "./hooks/use-contact-picker";
import { useImportFlow } from "./hooks/use-import-flow";

/**
 * Renders the button and the dialog.
 *
 * @returns The button and the (closed) dialog.
 */
export function ImportClients(): ReactElement {
  const t = useTranslations("clients.import");
  const locale = useLocale() as AppLocale;
  const [open, setOpen] = useState(false);
  const flow = useImportFlow(() => {
    flow.reset();
    setOpen(false);
  });
  const picker = useContactPicker();
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      <ImportClientsDialog
        open={open}
        onOpenChange={setOpen}
        flow={flow}
        picker={picker}
        dir={DIRECTION[locale]}
      />
    </>
  );
}
