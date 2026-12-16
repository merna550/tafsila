/** Confirmation dialog for deleting one of her charts. */
import { Button, Dialog } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link DeleteChartDialog}. */
interface DeleteChartDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** Name of the chart. */
  readonly name: string;
  /** Runs the deletion. */
  readonly onConfirm: () => void;
  /** True while deleting. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the confirmation.
 *
 * @param props - Open state, chart name and handlers.
 * @returns The dialog.
 */
export function DeleteChartDialog(props: Readonly<DeleteChartDialogProps>): ReactElement {
  const { open, onOpenChange, name, onConfirm, pending, dir } = props;
  const t = useTranslations("sizeCharts");
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      dir={dir}
      title={t("deleteDialog.title")}
      description={t("deleteDialog.body", { name })}
      closeLabel={t("newDialog.close")}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("deleteDialog.cancel")}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>
            {t("deleteDialog.confirm")}
          </Button>
        </div>
      }
    />
  );
}
