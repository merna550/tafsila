/** The progress track of an order: six segments, the stages up to the current one filled with their colour. */
import { ORDER_STAGES, type OrderStage } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "../model/order-view";

/** Props for {@link OrderStageTrack}. */
interface OrderStageTrackProps {
  /** The order's current stage. */
  readonly stage: OrderStage;
}

/**
 * Renders the track; the current stage is bold and marked for screen readers.
 *
 * @param props - The current stage.
 * @returns The track.
 */
export function OrderStageTrack({ stage }: Readonly<OrderStageTrackProps>): ReactElement {
  const t = useTranslations("orders.stages");
  const current = ORDER_STAGES.indexOf(stage);
  return (
    <ol className="grid grid-cols-6 gap-2 rounded-lg border border-line bg-surface p-4">
      {ORDER_STAGES.map((item, index) => (
        <li key={item} aria-current={index === current ? "step" : undefined} className="flex flex-col gap-2">
          <span className={`h-1.5 rounded-full ${index <= current ? STAGE_STYLES[item].bar : "bg-line"}`} />
          <span className={`text-xs ${index === current ? "font-bold text-text" : "text-muted"}`}>
            {t(item)}
          </span>
        </li>
      ))}
    </ol>
  );
}
