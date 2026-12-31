/** The pieces of a client profile that show orders and money; the page fills them from the orders feature, so clients never import orders. */
import type { ReactNode } from "react";

/** Order-related parts of the client profile. */
export interface ClientProfileSlots {
  /** The "new order for her" button with its dialog. */
  readonly newOrder: ReactNode;
  /** Other actions of the header, such as the WhatsApp message button. */
  readonly actions: ReactNode;
  /** The account figures of the header (paid, remaining, average, order count). */
  readonly account: ReactNode;
  /** The latest orders card of the overview. */
  readonly recentOrders: ReactNode;
  /** Content of the orders tab. */
  readonly ordersTab: ReactNode;
  /** Content of the payments tab. */
  readonly paymentsTab: ReactNode;
  /** Action on each measurement set, for example "pattern with these measurements"; reads its set with `useCardMeasurementSet`. */
  readonly setAction?: ReactNode;
}
