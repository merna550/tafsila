"use client";
/** The /orders/[id] screen: title and stage pill, the progress track, the piece's details, the account card, the client link and the dialogs. */
import type { Order } from "@tafsila/schemas";
import { Breadcrumb, Button, Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { useState, type ReactElement } from "react";
import { useClients } from "@/features/clients";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { DIRECTION, Link, type AppLocale } from "@/shared/i18n";
import { OrderActionDialogs, type OrderDialog } from "./OrderActionDialogs";
import { OrderAccountCard } from "./components/OrderAccountCard";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { OrderStageTrack } from "./components/OrderStageTrack";
import { useOrderForm } from "./hooks/use-order-form";
import { useOrder } from "./hooks/use-orders";
import { formatDueDate, STAGE_STYLES } from "./model/order-view";

/** Props for {@link OrderDetailScreen}. */
interface OrderDetailScreenProps {
  /** Order id from the URL. */
  readonly id: string;
}

/**
 * Shows the path "Orders / title".
 *
 * @param props - The order title.
 * @param props.title - Title of the current order.
 * @returns The breadcrumb.
 */
function OrderBreadcrumb({ title }: Readonly<{ title: string }>): ReactElement {
  const t = useTranslations("orders");
  const link = (
    <Link href="/orders" className="font-semibold text-primary underline">
      {t("title")}
    </Link>
  );
  return (
    <Breadcrumb
      label={t("detail.breadcrumb")}
      items={[
        { key: "orders", content: link },
        { key: "order", content: title },
      ]}
    />
  );
}

/**
 * Shows what the piece is: client, due date and notes.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The card.
 */
function PieceCard({ order }: Readonly<{ order: Order }>): ReactElement {
  const t = useTranslations("orders.detail");
  const locale = useLocale();
  return (
    <Card title={t("piece")}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">{t("client")}</dt>
          <dd className="font-semibold text-text">
            <Link href={`/clients/${order.clientId}`} className="text-primary underline">
              {order.clientName}
            </Link>
          </dd>
        </div>
        <div>
          <dt className="text-muted">{t("dueDate")}</dt>
          <dd className="font-semibold text-text">
            {order.dueDate === null ? t("noDue") : formatDueDate(order.dueDate, locale)}
          </dd>
        </div>
      </dl>
      {order.notes ? (
        <p className="rounded-md bg-surface-hover p-3 text-sm text-text">{order.notes}</p>
      ) : null}
    </Card>
  );
}

/** Props for {@link OrderHeader}. */
interface OrderHeaderProps {
  /** The order. */
  readonly order: Order;
  /** Opens the delete confirmation. */
  readonly onDelete: () => void;
  /** Opens the edit dialog. */
  readonly onEdit: () => void;
  /** Opens the stage dialog. */
  readonly onStage: () => void;
}

/**
 * The title, the stage pill and the three action buttons.
 *
 * @param props - The order and the handlers.
 * @returns The header.
 */
function OrderHeader({ order, onDelete, onEdit, onStage }: Readonly<OrderHeaderProps>): ReactElement {
  const t = useTranslations("orders");
  const tStages = useTranslations("orders.stages");
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-text">{order.title}</h1>
        <span
          className={`w-fit rounded-full px-3 py-1 text-sm font-semibold ${STAGE_STYLES[order.stage].pill}`}
        >
          {tStages(order.stage)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onDelete}>
          {t("detail.delete")}
        </Button>
        <Button variant="secondary" onClick={onEdit}>
          {t("detail.edit")}
        </Button>
        <Button onClick={onStage}>{t("detail.changeStage")}</Button>
      </div>
    </header>
  );
}

/**
 * Shows the loaded order with its actions and dialogs.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The content.
 */
function OrderDetailContent({ order }: Readonly<{ order: Order }>): ReactElement {
  const locale = useLocale() as AppLocale;
  const dir = DIRECTION[locale];
  const clients = useClients("", 100);
  const [dialog, setDialog] = useState<OrderDialog>(null);
  /**
   * Closes whichever dialog is open.
   *
   * @returns Nothing.
   */
  const close = (): void => setDialog(null);
  const { form, onSubmit, pending, reset } = useOrderForm({ order, onSaved: close });
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <OrderBreadcrumb title={order.title} />
      <OrderHeader
        order={order}
        onDelete={() => setDialog("delete")}
        onEdit={() => {
          reset();
          setDialog("edit");
        }}
        onStage={() => setDialog("stage")}
      />
      <OrderStageTrack stage={order.stage} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <PieceCard order={order} />
        </div>
        <OrderAccountCard order={order} onRecordPayment={() => setDialog("payment")} />
      </div>
      <OrderFormDialog
        open={dialog === "edit"}
        onOpenChange={(next) => (next ? setDialog("edit") : close())}
        editing
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={dir}
        clients={clients.clients}
      />
      <OrderActionDialogs order={order} dialog={dialog} onClose={close} />
    </div>
  );
}

/**
 * Loads one order; another user's order (or a bad id) shows the standard not-found page.
 *
 * @param props - The order id.
 * @returns The screen.
 */
export function OrderDetailScreen({ id }: Readonly<OrderDetailScreenProps>): ReactElement {
  const order = useOrder(id);
  const error = order.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState isPending={order.isPending} error={error} isEmpty={false} onRetry={() => void order.refetch()}>
      {order.data ? <OrderDetailContent order={order.data} /> : null}
    </DataState>
  );
}
