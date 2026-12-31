"use client";
/** The /orders/[id] screen: header card (title, actions, dated stage track), the piece, pattern, account and client cards and the dialogs. */
import type { MeasurementSet, Order, OrderStage } from "@tafsila/schemas";
import { ActionMenu, Breadcrumb, Button, Card } from "@tafsila/ui";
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
import { ApprovalPill } from "@/entities/order";
import { OrderGarmentTile } from "./components/OrderGarmentTile";
import { OrderStageTrack } from "./components/OrderStageTrack";
import { formatDueDate, stageDates } from "./model/order-view";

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
  /** When each stage was entered, for the track. */
  readonly dates: Partial<Record<OrderStage, string>>;
  /** Opens the delete confirmation. */
  readonly onDelete: () => void;
  /** Opens the stage dialog. */
  readonly onStage: () => void;
  /** The client's phone, once loaded. */
  readonly phone: string | null | undefined;
  /** The fitting link, or nothing. */
  readonly fitting: ReactNode;
  /** The approval link, or nothing. */
  readonly approval: ReactNode;
}

/**
 * The header card: the piece's tile, title and subtitle, the actions, and under them the stage track.
 *
 * @param props - The order and the handlers.
 * @returns The header.
 */
function OrderHeader({
  order,
  dates,
  onDelete,
  onStage,
  phone,
  fitting,
  approval,
}: Readonly<OrderHeaderProps>): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale();
  const dir = DIRECTION[locale as AppLocale];
  const subtitle =
    order.dueDate === null
      ? t("detail.subtitleNoDue", { client: order.clientName })
      : t("detail.subtitle", { client: order.clientName, date: formatDueDate(order.dueDate, locale) });
  return (
    <Card>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <OrderGarmentTile stage={order.stage} size="lg" />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold text-text">{order.title}</h1>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {subtitle}
              <ApprovalPill status={order.approvalStatus} className="py-1 text-sm" />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onStage}>{t("detail.changeStage")}</Button>
          <SendUpdateButton order={order} phone={phone} />
          {order.stage === "fitting" ? fitting : null}
          {approval}
          <ActionMenu
            label={t("detail.more")}
            dir={dir}
            items={[{ key: "delete", label: t("detail.delete"), onSelect: onDelete, tone: "danger" }]}
          />
        </div>
      </header>
      <div className="border-t border-line pt-4">
        <OrderStageTrack stage={order.stage} dates={dates} />
      </div>
    </Card>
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
        dates={stageDates(events.data?.items ?? [], order.deliveredAt)}
        onDelete={() => setDialog("delete")}
        onStage={() => setDialog("stage")}
        phone={phone}
        fitting={fitting}
        approval={approval}
      />
      <OrderDetailBody
        order={order}
        pattern={pattern}
        phone={phone}
        measurements={measurements}
        photos={<OrderPhotosSection orderId={order.id} />}
        stock={<OrderStockSection order={order} />}
        onRecordPayment={() => setDialog("payment")}
        onEdit={() => {
          reset();
          setDialog("edit");
        }}
        pricing={pricing.button}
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
