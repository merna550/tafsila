/** The progress of an order: six numbered steps joined by a dashed line, the current one filled with its stage colour, and the date each reached stage was entered. */
import { ORDER_STAGES, type OrderStage } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatCairoDate, type DateLocale } from "@/shared/format";
import { STAGE_STYLES } from "@/entities/order";

/** Props for {@link OrderStageTrack}. */
interface OrderStageTrackProps {
  /** The order's current stage. */
  readonly stage: OrderStage;
  /** When each stage was last entered (ISO), from the order's history; a reached stage without one shows a dash. */
  readonly dates?: Partial<Record<OrderStage, string>>;
}

/**
 * Classes of a step's circle: filled when current, tinted when passed, plain when still ahead.
 *
 * @param item - The stage of the step.
 * @param index - Its position.
 * @param current - Position of the current stage.
 * @returns The classes.
 */
function circleClasses(item: OrderStage, index: number, current: number): string {
  if (index === current) return `${STAGE_STYLES[item].bar} border-transparent text-surface`;
  if (index < current) return `${STAGE_STYLES[item].pill} border-transparent`;
  return "border-line bg-surface text-muted";
}

/**
 * Renders the steps; the current one is bold and marked for screen readers.
 *
 * @param props - The current stage and the stage dates.
 * @returns The track.
 */
export function OrderStageTrack({ stage, dates = {} }: Readonly<OrderStageTrackProps>): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale() as DateLocale;
  const current = ORDER_STAGES.indexOf(stage);
  return (
    <ol aria-label={t("stageTrack.label")} className="relative flex justify-between gap-1">
      <span aria-hidden="true" className="absolute inset-x-4 top-4 border-t border-dashed border-line" />
      {ORDER_STAGES.map((item, index) => {
        const at = index <= current ? dates[item] : undefined;
        return (
          <li
            key={item}
            aria-current={index === current ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center gap-1 text-center"
          >
            <span
              className={`flex size-8 items-center justify-center rounded-full border text-xs font-bold ${circleClasses(item, index, current)}`}
            >
              {index + 1}
            </span>
            <span className={`text-xs ${index === current ? "font-bold text-text" : "text-muted"}`}>
              {t(`stages.${item}`)}
            </span>
            {index <= current ? (
              <span data-testid={`stage-date-${item}`} className="text-xs text-muted">
                {at === undefined ? t("stageTrack.noDate") : formatCairoDate(new Date(at), locale)}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
