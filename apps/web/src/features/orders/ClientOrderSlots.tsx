"use client";
/** Client components for the order parts of a client's profile: "new order for her", account, latest orders, orders tab and payments tab. */
import { Button, PlusIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useClient } from "@/features/clients";
import { DataState } from "@/shared/data-state";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { ClientAccountCard, ClientPaymentsTable, ClientRecentOrders } from "./components/ClientOrderPanels";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { OrdersListView } from "./components/OrdersListView";
import { useOrderForm } from "./hooks/use-order-form";
import { useOrders } from "./hooks/use-orders";

/** Props of the slot components: the client they belong to. */
interface ClientProps {
  /** Client id. */
  readonly clientId: string;
}

/**
 * The "new order for her" button; the dialog opens with the client chosen.
 *
 * @param props - Client id.
 * @returns The button and its dialog.
 */
export function NewOrderForClient({ clientId }: Readonly<ClientProps>): ReactElement {
  const client = useClient(clientId);
  const t = useTranslations("clients.profile");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { form, onSubmit, pending, reset } = useOrderForm({
    onSaved: (order) => router.push(`/orders/${order.id}`),
  });
  return (
    <>
      <Button
        onClick={() => {
          reset(clientId);
          setOpen(true);
        }}
      >
        <PlusIcon className="size-5" />
        {t("newOrder")}
      </Button>
      <OrderFormDialog
        open={open}
        onOpenChange={setOpen}
        editing={false}
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={DIRECTION[locale]}
        clients={[{ id: clientId, name: client.data?.name ?? "" }]}
      />
    </>
  );
}

/**
 * Loads her orders and draws a panel from them, with the loading and error states.
 *
 * @param props - Client id and the panel to draw.
 * @param props.panel - Draws the panel from her orders.
 * @returns The panel, a skeleton or an error.
 */
function Orders({
  clientId,
  panel,
}: Readonly<ClientProps & { panel: "account" | "recent" | "list" | "payments" }>): ReactElement {
  const orders = useOrders(clientId);
  const items = orders.data?.items ?? [];
  return (
    <DataState
      isPending={orders.isPending}
      error={orders.error}
      isEmpty={false}
      onRetry={() => void orders.refetch()}
    >
      {panel === "account" ? <ClientAccountCard orders={items} /> : null}
      {panel === "recent" ? <ClientRecentOrders orders={items} /> : null}
      {panel === "list" ? <OrdersListView orders={items} /> : null}
      {panel === "payments" ? <ClientPaymentsTable orders={items} /> : null}
    </DataState>
  );
}

/**
 * The account card of the overview.
 *
 * @param props - Client id.
 * @returns The card.
 */
export function ClientAccountPanel({ clientId }: Readonly<ClientProps>): ReactElement {
  return <Orders clientId={clientId} panel="account" />;
}

/**
 * The latest orders card of the overview.
 *
 * @param props - Client id.
 * @returns The card.
 */
export function ClientRecentOrdersPanel({ clientId }: Readonly<ClientProps>): ReactElement {
  return <Orders clientId={clientId} panel="recent" />;
}

/**
 * The orders tab.
 *
 * @param props - Client id.
 * @returns The list.
 */
export function ClientOrdersPanel({ clientId }: Readonly<ClientProps>): ReactElement {
  return <Orders clientId={clientId} panel="list" />;
}

/**
 * The payments tab.
 *
 * @param props - Client id.
 * @returns The table.
 */
export function ClientPaymentsPanel({ clientId }: Readonly<ClientProps>): ReactElement {
  return <Orders clientId={clientId} panel="payments" />;
}
