"use client";
/** The /orders screen: the six-stage board, the "new order" button and its dialog. */
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { PageHeader, Button, PlusIcon } from "@tafsila/ui";
import { useClients } from "@/features/clients";
import { DataState } from "@/shared/data-state";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { OrdersBoard } from "./components/OrdersBoard";
import { useOrderForm } from "./hooks/use-order-form";
import { useOrders } from "./hooks/use-orders";
import { todayText } from "./model/order-view";

/** Most clients offered in the dialog's picker (the API maximum page). */
const CLIENT_CHOICES = 100;

/**
 * Loads the orders and composes the board screen.
 *
 * @returns The screen.
 */
export function OrdersScreen(): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const orders = useOrders();
  const clients = useClients("", CLIENT_CHOICES);
  const [creating, setCreating] = useState(false);
  const { form, onSubmit, pending, reset } = useOrderForm({
    onSaved: (order) => router.push(`/orders/${order.id}`),
  });
  const items = orders.data?.items ?? [];
  const open = items.filter((order) => order.stage !== "delivered").length;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={orders.data ? t("subtitle", { open }) : undefined}
        actions={
          <Button
            onClick={() => {
              reset();
              setCreating(true);
            }}
          >
            <PlusIcon className="size-5" />
            {t("new")}
          </Button>
        }
      />
      <DataState
        isPending={orders.isPending}
        error={orders.error}
        isEmpty={orders.data !== undefined && items.length === 0}
        onRetry={() => void orders.refetch()}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
      >
        <OrdersBoard orders={items} today={todayText(new Date())} />
      </DataState>
      <OrderFormDialog
        open={creating}
        onOpenChange={setCreating}
        editing={false}
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={DIRECTION[locale]}
        clients={clients.clients}
      />
    </div>
  );
}
