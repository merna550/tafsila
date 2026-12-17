/** The body of the order page under the header: stage track, piece and pattern cards, account, payment history and client cards. */
import type { Order, OrderStage } from "@tafsila/schemas";
import type { ReactElement, ReactNode } from "react";
import { OrderAccountCard } from "./OrderAccountCard";
import { OrderClientCard } from "./OrderClientCard";
import { OrderPaymentHistory } from "../OrderPaymentHistory";
import { OrderPatternCard } from "./OrderPatternCard";
import { OrderPieceCard } from "./OrderPieceCard";
import { OrderStageTrack } from "./OrderStageTrack";

/** Props for {@link OrderDetailBody}. */
interface OrderDetailBodyProps {
  /** The order. */
  readonly order: Order;
  /** When each stage was entered. */
  readonly dates: Partial<Record<OrderStage, string>>;
  /** Design title and version number of the linked pattern, once loaded. */
  readonly pattern: { readonly designTitle?: string; readonly versionNo?: number };
  /** Client phone. */
  readonly phone: string | null | undefined;
  /** The measurement set the order uses; null when none. */
  readonly measurements: { readonly id: string; readonly createdAt: string } | null;
  /** The photos card (wired to its data by the screen). */
  readonly photos: ReactNode;
  /** The "fabric from stock" card (wired to its data by the screen). */
  readonly stock: ReactNode;
  /** Opens the payment dialog. */
  readonly onRecordPayment: () => void;
}

/**
 * Lays the cards out: the piece and the pattern beside the account and the client.
 *
 * @param props - The order and what was loaded about it.
 * @returns The body.
 */
export function OrderDetailBody({
  order,
  dates,
  pattern,
  phone,
  measurements,
  photos,
  stock,
  onRecordPayment,
}: Readonly<OrderDetailBodyProps>): ReactElement {
  return (
    <>
      <OrderStageTrack stage={order.stage} dates={dates} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <OrderPieceCard order={order} />
          {photos}
          {stock}
          <OrderPatternCard
            designId={order.designId}
            versionId={order.patternVersionId}
            designTitle={pattern.designTitle}
            versionNo={pattern.versionNo}
          />
        </div>
        <div className="flex flex-col gap-6">
          <OrderAccountCard order={order} onRecordPayment={onRecordPayment} />
          <OrderPaymentHistory orderId={order.id} />
          <OrderClientCard
            clientId={order.clientId}
            name={order.clientName}
            phone={phone}
            measurements={measurements}
          />
        </div>
      </div>
    </>
  );
}
