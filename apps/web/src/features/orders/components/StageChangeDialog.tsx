/** Dialog to move an order to another stage: one row per stage, the current and the next one tagged; any stage can be chosen so a mistake can be undone. */
import { ORDER_STAGES, type Order, type OrderStage } from "@tafsila/schemas";
import { Button, Dialog, Radio, RadioGroup } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";

/** Props for {@link StageChangeDialog}. */
interface StageChangeDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** The order: its stage, and number and title for the subtitle. */
  readonly order: Pick<Order, "stage" | "number" | "title">;
  /** Called with the chosen stage. */
  readonly onConfirm: (stage: OrderStage) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The stage after the current one, or the current one at the last stage.
 *
 * @param current - The current stage.
 * @returns The stage to preselect.
 */
function nextStage(current: OrderStage): OrderStage {
  return ORDER_STAGES[Math.min(ORDER_STAGES.indexOf(current) + 1, ORDER_STAGES.length - 1)] ?? current;
}

/**
 * Renders the stage picker dialog; the next stage is preselected.
 *
 * @param props - Open state, current stage and handlers.
 * @returns The dialog.
 */
export function StageChangeDialog(props: Readonly<StageChangeDialogProps>): ReactElement {
  const { open, onOpenChange, order, onConfirm, pending, dir } = props;
  const current = order.stage;
  const t = useTranslations("orders.stageDialog");
  const tStages = useTranslations("orders.stages");
  const next = nextStage(current);
  const [chosen, setChosen] = useState<OrderStage>(next);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      dir={dir}
      title={t("title")}
      description={`#${String(order.number)} · ${order.title}`}
      closeLabel={t("close")}
      footer={
        <div className="flex flex-wrap justify-start gap-2">
          <Button disabled={pending || chosen === current} onClick={() => onConfirm(chosen)}>
            {t("confirm", { stage: tStages(chosen) })}
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
        </div>
      }
    >
      <RadioGroup dir={dir} value={chosen} onValueChange={(value) => setChosen(value as OrderStage)}>
        {ORDER_STAGES.map((stage) => (
          <label
            key={stage}
            htmlFor={`stage-${stage}`}
            className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm ${
              stage === chosen ? "border-primary bg-primary-soft" : "border-line bg-surface"
            }`}
          >
            <Radio id={`stage-${stage}`} value={stage} />
            <span aria-hidden="true" className={`size-2.5 rounded-full ${STAGE_STYLES[stage].dot}`} />
            <span className={stage === chosen ? "font-semibold text-text" : "text-text"}>
              {tStages(stage)}
            </span>
            {stage === current || stage === next ? (
              <span className="ms-auto text-xs text-muted">
                {stage === current ? t("currentTag") : t("nextTag")}
              </span>
            ) : null}
          </label>
        ))}
      </RadioGroup>
    </Dialog>
  );
}
