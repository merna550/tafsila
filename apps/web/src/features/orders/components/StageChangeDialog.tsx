/** Dialog to move an order to another stage; any stage can be chosen so a mistake can be undone. */
import { ORDER_STAGES, type OrderStage } from "@tafsila/schemas";
import { Button, Dialog, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";

/** Props for {@link StageChangeDialog}. */
interface StageChangeDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** The order's current stage (the starting choice). */
  readonly current: OrderStage;
  /** Called with the chosen stage. */
  readonly onConfirm: (stage: OrderStage) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the stage picker dialog.
 *
 * @param props - Open state, current stage and handlers.
 * @returns The dialog.
 */
export function StageChangeDialog(props: Readonly<StageChangeDialogProps>): ReactElement {
  const { open, onOpenChange, current, onConfirm, pending, dir } = props;
  const t = useTranslations("orders.stageDialog");
  const tStages = useTranslations("orders.stages");
  const [chosen, setChosen] = useState<OrderStage>(current);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dir={dir} title={t("title")} closeLabel={t("close")}>
      <div className="flex flex-col gap-4">
        <Select
          dir={dir}
          aria-label={t("label")}
          value={chosen}
          onValueChange={(value) => setChosen(value as OrderStage)}
          options={ORDER_STAGES.map((stage) => ({ value: stage, label: tStages(stage) }))}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button disabled={pending || chosen === current} onClick={() => onConfirm(chosen)}>
            {t("confirm")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
