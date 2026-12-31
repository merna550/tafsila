/** The body of the order page under the header: piece, pattern, photos and stock cards beside the account (with its payments) and client cards. */
import type { Order } from "@tafsila/schemas";
import type { ReactElement, ReactNode } from "react";
import { OrderAccountCard } from "./OrderAccountCard";
import { OrderClientCard } from "./OrderClientCard";
import { OrderPaymentHistory } from "../OrderPaymentHistory";
import { OrderPatternCard } from "./OrderPatternCard";
import { OrderPieceCard } from "./OrderPieceCard";

/** Props for {@link OrderDetailBody}. */
interface OrderDetailBodyProps {
  /** The order. */
  readonly order: Order;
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
  /** Opens the edit dialog. */
  readonly onEdit: () => void;
  /** The pricing link, shown beside the account title, or nothing. */
  readonly pricing: ReactNode;
}

/**
 * Lays the cards out: the piece, the pattern, photos and stock beside the account (with its payments) and the client.
 *
 * @param props - The order and what was loaded about it.
 * @returns The body.
 */
export function OrderDetailBody({
  order,
  pattern,
  phone,
  measurements,
  photos,
  stock,
  onRecordPayment,
  onEdit,
  pricing,
}: Readonly<OrderDetailBodyProps>): ReactElement {
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <OrderPieceCard order={order} onEdit={onEdit} />
          <OrderPatternCard
            designId={order.designId}
            versionId={order.patternVersionId}
            designTitle={pattern.designTitle}
            versionNo={pattern.versionNo}
          />
          {photos}
          {stock}
        </div>
        <div className="flex flex-col gap-6">
          <OrderAccountCard
            order={order}
            onRecordPayment={onRecordPayment}
            titleAction={pricing}
            history={<OrderPaymentHistory orderId={order.id} />}
          />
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
