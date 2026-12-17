/** The header of the fitting screen: path, title with the stage pill, and the two action buttons. */
import type { Order } from "@tafsila/schemas";
import { Breadcrumb, Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { Link } from "@/shared/i18n";

/** Props for {@link FitHeader}. */
export interface FitHeaderProps {
  /** The order. */
  readonly order: Order;
  /** Version number the apply button names. */
  readonly nextVersionNo: number;
  /** True when apply is allowed. */
  readonly canApply: boolean;
  /** True while saving or applying. */
  readonly busy: boolean;
  /** True when the order has no linked pattern. */
  readonly noPattern: boolean;
  /** Called by "apply to pattern". */
  readonly onApply: () => void;
  /** Called by "save as note only". */
  readonly onNote: () => void;
}

/**
 * Renders the header.
 *
 * @param props - The order and the button state.
 * @returns The header.
 */
export function FitHeader({
  order,
  nextVersionNo,
  canApply,
  busy,
  noPattern,
  onApply,
  onNote,
}: Readonly<FitHeaderProps>): ReactElement {
  const t = useTranslations("fitting");
  const tOrders = useTranslations("orders");
  const tStages = useTranslations("orders.stages");
  const orders = (
    <Link href="/orders" className="font-semibold text-primary underline">
      {tOrders("title")}
    </Link>
  );
  const order_ = (
    <Link href={`/orders/${order.id}`} className="font-semibold text-primary underline">
      {tOrders("card.number", { number: order.number })}
    </Link>
  );
  return (
    <>
      <Breadcrumb
        label={t("breadcrumb")}
        items={[
          { key: "orders", content: orders },
          { key: "order", content: order_ },
          { key: "fitting", content: t("title") },
        ]}
      />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-text">{t("heading", { name: order.clientName })}</h1>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STAGE_STYLES[order.stage].pill}`}>
            {tStages(order.stage)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} onClick={onNote}>
            {t("actions.noteOnly")}
          </Button>
          <Button
            disabled={!canApply || busy}
            onClick={onApply}
            aria-describedby={noPattern ? "fit-no-pattern" : undefined}
          >
            {t("actions.apply", { n: nextVersionNo })}
          </Button>
        </div>
      </header>
    </>
  );
}
