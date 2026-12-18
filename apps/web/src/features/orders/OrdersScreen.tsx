"use client";
/** The /orders screen: the six-stage board, the "new order" button and its dialog. */
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { PageHeader, Button, PlusIcon } from "@tafsila/ui";
import { useClients } from "@/features/clients";
import { RequestsBanner, RequestsDrawer, useDrawerState } from "@/features/incoming-requests";
import { DataState } from "@/shared/data-state";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { OrdersView } from "./components/OrdersView";
import { useOrderForm } from "./hooks/use-order-form";
import { useOrders } from "./hooks/use-orders";
import { todayText } from "./model/order-view";

/** Most clients offered in the dialog's picker (the API maximum page). */
const CLIENT_CHOICES = 100;

/** Props for {@link OrdersScreen}. */
export interface OrdersScreenProps {
  /** Public request links are on in this environment (the page reads REQUEST_LINK_PUBLIC_ENABLED). */
  readonly requestLinkAvailable: boolean;
}

/**
 * Loads the orders and composes the board screen.
 *
 * @param props - The public-links flag, passed on to the requests drawer.
 * @returns The screen.
 */
export function OrdersScreen({ requestLinkAvailable }: Readonly<OrdersScreenProps>): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const orders = useOrders();
  const clients = useClients("", CLIENT_CHOICES);
  const [creating, setCreating] = useState(false);
  const drawer = useDrawerState();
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
      <RequestsBanner onOpen={() => drawer.setOpen(true)} />
      <DataState
        isPending={orders.isPending}
        error={orders.error}
        isEmpty={orders.data !== undefined && items.length === 0}
        onRetry={() => void orders.refetch()}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
      >
        <OrdersView orders={items} today={todayText(new Date())} />
      </DataState>
      <RequestsDrawer
        open={drawer.open}
        onOpenChange={drawer.setOpen}
        requestLinkAvailable={requestLinkAvailable}
      />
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
