/** Colours of the six order stages, from the `order-*` design tokens; shared by the orders and clients screens. */
import type { OrderStage } from "@tafsila/schemas";

/** Tailwind classes of one stage; written out in full so the class scanner finds them (colours are design tokens). */
export interface StageStyle {
  /** Top border colour of a board card. */
  readonly edge: string;
  /** Colour of a track segment. */
  readonly bar: string;
  /** Pill background and text. */
  readonly pill: string;
  /** Small dot. */
  readonly dot: string;
}

/** Classes per stage, from the `order-*` tokens. */
export const STAGE_STYLES: Readonly<Record<OrderStage, StageStyle>> = {
  waiting_deposit: {
    edge: "border-t-order-waiting",
    bar: "bg-order-waiting",
    pill: "bg-order-waiting-soft text-order-waiting-ink",
    dot: "bg-order-waiting",
  },
  measuring: {
    edge: "border-t-order-measuring",
    bar: "bg-order-measuring",
    pill: "bg-order-measuring-soft text-order-measuring-ink",
    dot: "bg-order-measuring",
  },
  sewing: {
    edge: "border-t-order-sewing",
    bar: "bg-order-sewing",
    pill: "bg-order-sewing-soft text-order-sewing-ink",
    dot: "bg-order-sewing",
  },
  fitting: {
    edge: "border-t-order-fitting",
    bar: "bg-order-fitting",
    pill: "bg-order-fitting-soft text-order-fitting-ink",
    dot: "bg-order-fitting",
  },
  ready: {
    edge: "border-t-order-ready",
    bar: "bg-order-ready",
    pill: "bg-order-ready-soft text-order-ready-ink",
    dot: "bg-order-ready",
  },
  delivered: {
    edge: "border-t-order-delivered",
    bar: "bg-order-delivered",
    pill: "bg-order-delivered-soft text-order-delivered-ink",
    dot: "bg-order-delivered",
  },
};
