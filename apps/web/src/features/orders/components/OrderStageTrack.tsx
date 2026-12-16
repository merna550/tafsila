/** The progress track of an order: six segments with the date each stage was reached, the stages up to the current one filled with their colour. */
import { ORDER_STAGES, type OrderStage } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatCairoDate, type DateLocale } from "@/shared/format";
import { STAGE_STYLES } from "../model/order-view";

/** Props for {@link OrderStageTrack}. */
interface OrderStageTrackProps {
  /** The order's current stage. */
  readonly stage: OrderStage;
  /** When each stage was last entered (ISO), from the order's history; a missing stage shows a dash. */
  readonly dates?: Partial<Record<OrderStage, string>>;
}

/**
 * Renders the track; the current stage is bold and marked for screen readers.
 *
 * @param props - The current stage and the stage dates.
 * @returns The track.
 */
export function OrderStageTrack({ stage, dates = {} }: Readonly<OrderStageTrackProps>): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale() as DateLocale;
  const current = ORDER_STAGES.indexOf(stage);
  return (
    <ol
      aria-label={t("stageTrack.label")}
      className="grid grid-cols-3 gap-x-2 gap-y-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-6"
    >
      {ORDER_STAGES.map((item, index) => {
        const at = index <= current ? dates[item] : undefined;
        return (
          <li
            key={item}
            aria-current={index === current ? "step" : undefined}
            className="flex flex-col gap-2"
          >
            <span className={`h-1.5 rounded-full ${index <= current ? STAGE_STYLES[item].bar : "bg-line"}`} />
            <span className={`text-xs ${index === current ? "font-bold text-text" : "text-muted"}`}>
              {t(`stages.${item}`)}
            </span>
            <span data-testid={`stage-date-${item}`} className="text-xs text-muted">
              {at === undefined ? t("stageTrack.noDate") : formatCairoDate(new Date(at), locale)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
