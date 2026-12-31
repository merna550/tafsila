/** The order a stock use is locked to, shown as a dashed card: a garment tile, "#1001 · piece" and the client. */
import type { ReactElement } from "react";
import type { StockOrderOption } from "./StockOrderOption";

/** Props for {@link LockedOrderCard}. */
export interface LockedOrderCardProps {
  /** The order, with its number, title and client. */
  readonly order: StockOrderOption & {
    readonly number: string;
    readonly title: string;
    readonly client: string;
  };
}

/**
 * Renders the card.
 *
 * @param props - The order.
 * @returns The card.
 */
export function LockedOrderCard({ order }: Readonly<LockedOrderCardProps>): ReactElement {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-line bg-background p-3">
      <span
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-md bg-accent-soft text-accent"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 3h6l-1 5 3 13H7L10 8z" />
          <path d="M8.5 9h7" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-bold text-text">
          {order.number} · {order.title}
        </span>
        <span className="truncate text-sm text-muted">{order.client}</span>
      </span>
    </div>
  );
}
