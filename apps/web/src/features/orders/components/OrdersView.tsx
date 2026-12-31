"use client";
/** The orders area under the header: a board / list switch (kept in the address as `?view=list`) and, in list view, a search box (filled from `?q=`, which the workshop home's search sends). */
import type { Order, OrderStage } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type ReactElement } from "react";
import { matchesSearch } from "../model/order-view";
import { OrdersBoard } from "./OrdersBoard";
import type { OrdersViewMode, OrdersViewState } from "../model/orders-view-state";
import { OrdersListCard } from "./OrdersListCard";

/**
 * Holds the view and the search; starts from `?view=list` or `?q=` (the home search).
 *
 * @returns The state.
 */
export function useOrdersViewState(): OrdersViewState {
  const params = useSearchParams();
  const startQuery = params.get("q") ?? "";
  const initial: OrdersViewMode = params.get("view") === "list" || startQuery !== "" ? "list" : "board";
  const [mode, setMode] = useState<OrdersViewMode>(initial);
  const [query, setQuery] = useState(startQuery);
  const [stage, setStage] = useState<OrderStage | "all">("all");
  /**
   * Switches the view and records it in the address without reloading.
   *
   * @param next - The chosen view.
   */
  const choose = (next: OrdersViewMode): void => {
    setMode(next);
    const url = new URL(window.location.href);
    if (next === "list") url.searchParams.set("view", "list");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  };
  return { mode, choose, query, setQuery, stage, setStage };
}

/**
 * The button that flips between the board and the list, for the page header.
 *
 * @param props - The view state.
 * @param props.state - The state from {@link useOrdersViewState}.
 * @returns The button.
 */
export function OrdersViewSwitch({ state }: Readonly<{ state: OrdersViewState }>): ReactElement {
  const t = useTranslations("orders.views");
  const toList = state.mode === "board";
  return (
    <Button variant="secondary" onClick={() => state.choose(toList ? "list" : "board")}>
      {toList ? t("showList") : t("showBoard")}
    </Button>
  );
}

/** Props for {@link OrdersView}. */
interface OrdersViewProps {
  /** All orders. */
  readonly orders: readonly Order[];
  /** Today as `YYYY-MM-DD`. */
  readonly today: string;
  /** The view state (the switch lives in the page header). */
  readonly state: OrdersViewState;
}

/**
 * Renders the chosen view; in list view a search box and the density switch sit above the table.
 *
 * @param props - Orders, today and the view state.
 * @returns The view.
 */
export function OrdersView({ orders, today, state }: Readonly<OrdersViewProps>): ReactElement {
  const { mode, query, stage } = state;
  const visible = orders.filter(
    (order) => (stage === "all" || order.stage === stage) && matchesSearch(order, query),
  );
  return mode === "board" ? (
    <OrdersBoard orders={orders} today={today} />
  ) : (
    <OrdersListCard orders={visible} total={orders} today={today} state={state} />
  );
}
