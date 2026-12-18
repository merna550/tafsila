/** The "save as template" dialog: a name (required) and the garment type, prefilled from the order. */
import { Button, Dialog, FormField, Input } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";

/** Props for {@link SaveTemplateDialog}. */
export interface SaveTemplateDialogProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** Garment type of the order, "" when it has none. */
  readonly garmentType: string;
  /** True while saving. */
  readonly pending: boolean;
  /** Saves; resolves true when it worked (the dialog then closes). */
  readonly onSave: (name: string, garmentType: string | null) => Promise<boolean>;
}

/**
 * Renders the dialog; an empty name shows an error instead of calling the API.
 *
 * @param props - State and handlers.
 * @returns The dialog.
 */
export function SaveTemplateDialog(props: Readonly<SaveTemplateDialogProps>): ReactElement {
  const { open, onOpenChange, garmentType, pending, onSave } = props;
  const t = useTranslations("pricing.template");
  const locale = useLocale() as AppLocale;
  const [name, setName] = useState("");
  const [garment, setGarment] = useState(garmentType);
  const [error, setError] = useState(false);
  /**
   * Saves the template when it has a name.
   *
   * @returns Nothing; closes the dialog on success.
   */
  const submit = async (): Promise<void> => {
    if (name.trim() === "") {
      setError(true);
      return;
    }
    if (await onSave(name.trim(), garment.trim() === "" ? null : garment.trim())) {
      setName("");
      setError(false);
      onOpenChange(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      dir={DIRECTION[locale]}
      title={t("dialogTitle")}
      description={t("dialogDescription")}
      closeLabel={t("close")}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button disabled={pending} onClick={() => void submit()}>
            {t("save")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <FormField label={t("name")} error={error ? t("nameRequired") : undefined}>
          {(control) => <Input {...control} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label={t("garment")}>
          {(control) => (
            <Input {...control} value={garment} onChange={(event) => setGarment(event.target.value)} />
          )}
        </FormField>
      </div>
    </Dialog>
  );
}
