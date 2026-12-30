/** Asks before an imported drawing is deleted with its versions. */
import { Button, Dialog } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props of {@link DeleteDrawingDialog}. */
interface DeleteDrawingDialogProps {
  /** Title of the drawing; null while the dialog is closed. */
  readonly title: string | null;
  /** Closes without deleting. */
  readonly onCancel: () => void;
  /** Deletes. */
  readonly onConfirm: () => void;
  /** True while it is deleted. */
  readonly isPending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the question.
 *
 * @param props - The drawing and the handlers.
 * @returns The dialog.
 */
export function DeleteDrawingDialog({
  title,
  onCancel,
  onConfirm,
  isPending,
  dir,
}: Readonly<DeleteDrawingDialogProps>): ReactElement {
  const t = useTranslations("patternImport");
  return (
    <Dialog
      open={title !== null}
      onOpenChange={(open) => (open ? undefined : onCancel())}
      dir={dir}
      title={t("delete.title")}
      description={t("delete.text", { title: title ?? "" })}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={isPending} data-testid="delete-drawing">
            {t("delete.confirm")}
          </Button>
        </>
      }
    />
  );
}
