"use client";
/** The /orders/[id] screen: title, number and stage pill, the dated stage track, the piece, pattern, account and client cards and the dialogs. */
import type { MeasurementSet, Order } from "@tafsila/schemas";
import { Breadcrumb, Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { useState, type ReactElement, type ReactNode } from "react";
import { useClient, useClientMeasurementSets, useClients } from "@/features/clients";
import { useVersions } from "@/features/pattern-versions";
import { ApiError } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { DIRECTION, Link, type AppLocale } from "@/shared/i18n";
import { OrderActionDialogs, type OrderDialog } from "./OrderActionDialogs";
import { SendUpdateButton } from "./OrderWhatsAppActions";
import { OrderDetailBody } from "./components/OrderDetailBody";
import { OrderPhotosSection } from "./OrderPhotosSection";
import { OrderStockSection } from "./OrderStockSection";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { useOrderDesign } from "./hooks/use-order-design";
import { useOrderEvents } from "./hooks/use-order-events";
import { useOrderForm } from "./hooks/use-order-form";
import { useOrder } from "./hooks/use-orders";
import { ApprovalPill, STAGE_STYLES } from "@/entities/order";
import { stageDates } from "./model/order-view";

/** Props for {@link OrderDetailScreen}. */
interface OrderDetailScreenProps {
  /** Order id from the URL. */
  readonly id: string;
  /** The link to the fitting screen, shown while the order is at the fitting stage (an element from the page: this feature must not import fitting). */
  readonly fitting?: ReactNode;
  /** The link to the client approval screen, shown on every order (an element from the page, for the same reason). */
  readonly approval?: ReactNode;
  /** The link to the pricing screen, shown on every order, and the "price it from cost" link of the edit form (elements from the page, for the same reason). */
  readonly pricing?: { readonly button: ReactNode; readonly formLink: ReactNode };
}

/** No pricing links: the order page without the pricing screen. */
const NO_PRICING = { button: null, formLink: null } as const;

/**
 * Shows the path "Orders / #number".
 *
 * @param props - The order number.
 * @param props.number - Short number of the current order.
 * @returns The breadcrumb.
 */
function OrderBreadcrumb({ number }: Readonly<{ number: number }>): ReactElement {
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
        { key: "order", content: t("card.number", { number }) },
      ]}
    />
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
  /** The client's phone, once loaded. */
  readonly phone: string | null | undefined;
  /** The fitting link, or nothing. */
  readonly fitting: ReactNode;
  /** The pricing link, or nothing. */
  readonly pricing: ReactNode;
  /** The approval link, or nothing. */
  readonly approval: ReactNode;
}

/**
 * The title, the stage pill and the three action buttons.
 *
 * @param props - The order and the handlers.
 * @returns The header.
 */
function OrderHeader({
  order,
  onDelete,
  onEdit,
  onStage,
  phone,
  fitting,
  pricing,
  approval,
}: Readonly<OrderHeaderProps>): ReactElement {
  const t = useTranslations("orders");
  const tStages = useTranslations("orders.stages");
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-text">
          {order.title} · {order.clientName}
        </h1>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STAGE_STYLES[order.stage].pill}`}>
          {tStages(order.stage)}
        </span>
        <ApprovalPill status={order.approvalStatus} className="py-1 text-sm" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onDelete}>
          {t("detail.delete")}
        </Button>
        <Button variant="secondary" onClick={onEdit}>
          {t("detail.edit")}
        </Button>
        {order.stage === "fitting" ? fitting : null}
        {pricing}
        {approval}
        <SendUpdateButton order={order} phone={phone} />
        <Button onClick={onStage}>{t("detail.changeStage")}</Button>
      </div>
    </header>
  );
}

/**
 * The client's phone, the measurement set and the linked pattern of the order, once loaded.
 *
 * @param order - The order.
 * @returns The phone (or undefined) and the set (or null).
 */
function useClientInfo(order: Order): {
  phone: string | null | undefined;
  measurements: MeasurementSet | null;
  pattern: { designTitle: string | undefined; versionNo: number | undefined };
} {
  const design = useOrderDesign(order.designId);
  const versions = useVersions(order.designId ?? "");
  const client = useClient(order.clientId);
  const sets = useClientMeasurementSets(order.measurementSetId === null ? null : order.clientId);
  const measurements = sets.data?.items.find((set) => set.id === order.measurementSetId) ?? null;
  const versionNo = versions.versions.find((v) => v.id === order.patternVersionId)?.versionNo;
  return {
    phone: client.data?.phone,
    measurements,
    pattern: { designTitle: design.data?.design.title, versionNo },
  };
}

/**
 * Shows the loaded order with its actions and dialogs.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The content.
 */
function OrderDetailContent({
  order,
  fitting,
  pricing,
  approval,
}: Readonly<{
  order: Order;
  fitting: ReactNode;
  approval: ReactNode;
  pricing: NonNullable<OrderDetailScreenProps["pricing"]>;
}>): ReactElement {
  const dir = DIRECTION[useLocale() as AppLocale];
  const clients = useClients("", 100);
  const events = useOrderEvents(order.id);
  const { phone, measurements, pattern } = useClientInfo(order);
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
      <OrderBreadcrumb number={order.number} />
      <OrderHeader
        order={order}
        onDelete={() => setDialog("delete")}
        onEdit={() => {
          reset();
          setDialog("edit");
        }}
        onStage={() => setDialog("stage")}
        phone={phone}
        fitting={fitting}
        pricing={pricing.button}
        approval={approval}
      />
      <OrderDetailBody
        order={order}
        dates={stageDates(events.data?.items ?? [], order.deliveredAt)}
        pattern={pattern}
        phone={phone}
        measurements={measurements}
        photos={<OrderPhotosSection orderId={order.id} />}
        stock={<OrderStockSection order={order} />}
        onRecordPayment={() => setDialog("payment")}
      />
      <OrderFormDialog
        open={dialog === "edit"}
        onOpenChange={(next) => (next ? setDialog("edit") : close())}
        editing
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={dir}
        clients={clients.clients}
        priceLink={pricing.formLink}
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
export function OrderDetailScreen({
  id,
  fitting,
  approval,
  pricing = NO_PRICING,
}: Readonly<OrderDetailScreenProps>): ReactElement {
  const order = useOrder(id);
  const error = order.error;
  if (error instanceof ApiError && (error.kind === "not-found" || error.kind === "validation")) notFound();
  return (
    <DataState isPending={order.isPending} error={error} isEmpty={false} onRetry={() => void order.refetch()}>
      {order.data ? (
        <OrderDetailContent order={order.data} fitting={fitting} pricing={pricing} approval={approval} />
      ) : null}
    </DataState>
  );
}
