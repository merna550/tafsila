"use client";
/** The orders area under the header: a board / list switch (kept in the address as `?view=list`) and, in list view, a search box (filled from `?q=`, which the workshop home's search sends). */
import type { Order } from "@tafsila/schemas";
import { Input, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type ReactElement } from "react";
import { DensitySwitch } from "@/shared/data-table";
import { matchesSearch } from "../model/order-view";
import { OrdersBoard } from "./OrdersBoard";
import { OrdersListView } from "./OrdersListView";

/** The two ways to see the orders. */
type OrdersViewMode = "board" | "list";

/** Props for {@link OrdersView}. */
interface OrdersViewProps {
  /** All orders. */
  readonly orders: readonly Order[];
  /** Today as `YYYY-MM-DD`. */
  readonly today: string;
}

/**
 * Renders the switch and the chosen view; the switch writes the address without reloading.
 *
 * @param props - Orders and today.
 * @returns The view.
 */
export function OrdersView({ orders, today }: Readonly<OrdersViewProps>): ReactElement {
  const t = useTranslations("orders.views");
  const tList = useTranslations("orders.list");
  const params = useSearchParams();
  const startQuery = params.get("q") ?? "";
  const initial: OrdersViewMode = params.get("view") === "list" || startQuery !== "" ? "list" : "board";
  const [mode, setMode] = useState<OrdersViewMode>(initial);
  const [query, setQuery] = useState(startQuery);
  /**
   * Switches the view and records it in the address.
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
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          label={t("label")}
          value={mode}
          onChange={choose}
          options={[
            { value: "board", label: t("board") },
            { value: "list", label: t("list") },
          ]}
        />
        {mode === "list" ? (
          <>
            <Input
              type="search"
              aria-label={tList("search")}
              placeholder={tList("search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="max-w-sm"
            />
            <DensitySwitch />
          </>
        ) : null}
      </div>
      {mode === "board" ? (
        <OrdersBoard orders={orders} today={today} />
      ) : (
        <OrdersListView orders={orders.filter((order) => matchesSearch(order, query))} />
      )}
    </div>
  );
}
