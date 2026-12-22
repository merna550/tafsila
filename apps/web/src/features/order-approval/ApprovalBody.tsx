"use client";
/** The approval board: header with the status chip and actions, the phone preview, the timeline, the "after approval" cards, and the empty and "links off" states. */
import type { Order, OrderApprovalState, OrderEvent } from "@tafsila/schemas";
import { Breadcrumb, Button, Card, EmptyState } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { OrderEditAction } from "@/features/orders";
import { ApiError } from "@/shared/api";
import { Link } from "@/shared/i18n";
import { useApprovalWhatsApp } from "./hooks/use-approval-whatsapp";
import { useMakeApprovalLink } from "./hooks/use-order-approval";
import { AfterApprovalCards } from "./components/AfterApprovalCards";
import { ApprovalLinkCard } from "./components/ApprovalLinkCard";
import { ApprovalPhonePreview } from "./components/ApprovalPhonePreview";
import { ApprovalStatusChip } from "./components/ApprovalStatusChip";
import { ApprovalTimeline } from "./components/ApprovalTimeline";
import { ChangeRequestDialog } from "./components/ChangeRequestDialog";
import { buildTimeline } from "./model/timeline";

/** Props for {@link ApprovalBody}. */
export interface ApprovalBodyProps {
  /** The order. */
  readonly order: Order;
  /** The live link, or null when there is none. */
  readonly approval: OrderApprovalState | null;
  /** The order's history. */
  readonly events: readonly OrderEvent[];
}

/**
 * A link of the path.
 *
 * @param props - Target and text.
 * @param props.href - Where it goes.
 * @param props.children - The text.
 * @returns The link.
 */
function CrumbLink({ href, children }: Readonly<{ href: string; children: string }>): ReactElement {
  return (
    <Link href={href} className="font-semibold text-primary underline">
      {children}
    </Link>
  );
}

/**
 * The path "Orders / #number / Approval".
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The breadcrumb.
 */
function Crumbs({ order }: Readonly<{ order: Order }>): ReactElement {
  const t = useTranslations("orderApproval");
  const tOrders = useTranslations("orders");
  return (
    <Breadcrumb
      label={t("breadcrumb")}
      items={[
        { key: "orders", content: <CrumbLink href="/orders">{tOrders("title")}</CrumbLink> },
        {
          key: "order",
          content: (
            <CrumbLink href={`/orders/${order.id}`}>
              {tOrders("card.number", { number: order.number })}
            </CrumbLink>
          ),
        },
        { key: "approval", content: t("approvalCrumb") },
      ]}
    />
  );
}

/**
 * The warning shown while a link that is not approved no longer matches the order.
 *
 * @param props - The fields that differ.
 * @param props.fields - Field names from the state's `drift`.
 * @returns The notice, or null.
 */
function StaleNotice({ fields }: Readonly<{ fields: OrderApprovalState["drift"] }>): ReactElement | null {
  const t = useTranslations("orderApproval");
  if (fields.length === 0) return null;
  return (
    <p
      role="status"
      className="m-0 rounded-md border border-border bg-order-waiting-soft p-3 text-order-waiting-ink"
    >
      {t("stale", { fields: fields.map((field) => t(`fields.${field}`)).join("، ") })}
    </p>
  );
}

/**
 * The card shown when the order has no link: a short text and "send the link", or the "links are off" state.
 *
 * @param props - The handler and whether links are off.
 * @param props.off - True when the server answered that public links are off.
 * @param props.onSend - Makes the link.
 * @param props.pending - True while it is being made.
 * @returns The card.
 */
function NoLink({
  off,
  onSend,
  pending,
}: Readonly<{ off: boolean; onSend: () => void; pending: boolean }>): ReactElement {
  const t = useTranslations("orderApproval");
  return off ? (
    <EmptyState title={t("empty.off.title")} description={t("empty.off.body")} />
  ) : (
    <EmptyState
      title={t("empty.title")}
      description={t("empty.body")}
      action={
        <Button onClick={onSend} disabled={pending}>
          {pending ? t("actions.sending") : t("actions.sendLink")}
        </Button>
      }
    />
  );
}

/** Props for {@link ApprovalHeader}. */
interface ApprovalHeaderProps extends ApprovalBodyProps {
  /** Opens the change-request dialog. */
  readonly onChange: () => void;
  /** Makes a new link. */
  readonly onNewLink: () => void;
  /** Opens WhatsApp with the reminder. */
  readonly onRemind: () => void;
  /** True while a link is being made. */
  readonly pending: boolean;
  /** The current time. */
  readonly now: Date;
}

/**
 * The title, the status chip and the buttons: "edit specs" (a change request once approved), "new link" and the reminder.
 *
 * @param props - The order, its link and the handlers.
 * @returns The header.
 */
function ApprovalHeader({
  order,
  approval,
  onChange,
  onNewLink,
  onRemind,
  pending,
  now,
}: Readonly<Omit<ApprovalHeaderProps, "events">>): ReactElement {
  const t = useTranslations("orderApproval");
  const approved = approval?.status === "approved";
  const waiting = approval !== null && !approved;
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-text">{t("title", { client: order.clientName })}</h1>
        <ApprovalStatusChip approval={approval} now={now} />
      </div>
      <div className="flex flex-wrap gap-2">
        {approved ? (
          <Button variant="secondary" onClick={onChange}>
            {t("actions.editSpecs")}
          </Button>
        ) : (
          <OrderEditAction order={order}>{t("actions.editSpecs")}</OrderEditAction>
        )}
        {waiting ? (
          <Button variant="secondary" onClick={onNewLink} disabled={pending}>
            {t("actions.newLink")}
          </Button>
        ) : null}
        {waiting ? <Button onClick={onRemind}>{t("actions.reminder")}</Button> : null}
      </div>
    </header>
  );
}

/**
 * The phone preview beside the timeline and the "after approval" cards.
 *
 * @param props - The live link, the history and the current time.
 * @param props.approval - The live link.
 * @param props.events - The order's history.
 * @param props.now - The current time.
 * @returns The grid.
 */
function Board({
  approval,
  events,
  now,
}: Readonly<{ approval: OrderApprovalState; events: readonly OrderEvent[]; now: Date }>): ReactElement {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="order-2 lg:order-1">
        <ApprovalPhonePreview snapshot={approval.snapshot} />
      </div>
      <div className="order-1 flex min-w-0 flex-col gap-6 lg:order-2 lg:col-span-2">
        <ApprovalTimeline rows={buildTimeline(events, approval)} now={now} />
        <AfterApprovalCards />
      </div>
    </div>
  );
}

/**
 * The board of one order.
 *
 * @param props - The order, its live link and its history.
 * @returns The board.
 */
export function ApprovalBody({ order, approval, events }: Readonly<ApprovalBodyProps>): ReactElement {
  const make = useMakeApprovalLink(order.id);
  const whatsapp = useApprovalWhatsApp(order);
  const [link, setLink] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [now] = useState(() => new Date());
  const off = make.error instanceof ApiError && make.error.kind === "not-found";
  /**
   * Makes a link. The URL is kept in memory only, until the card is closed: never in the address bar, storage or analytics.
   *
   * @returns Nothing.
   */
  const makeLink = (): void => make.mutate(undefined, { onSuccess: (made) => setLink(made.url) });
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <Crumbs order={order} />
      <ApprovalHeader
        order={order}
        approval={approval}
        onChange={() => setChanging(true)}
        onNewLink={makeLink}
        onRemind={whatsapp.remind}
        pending={make.isPending}
        now={now}
      />
      {approval && approval.status !== "approved" ? <StaleNotice fields={approval.drift} /> : null}
      {link ? (
        <ApprovalLinkCard url={link} onWhatsApp={whatsapp.sendLink} onDone={() => setLink(null)} />
      ) : null}
      {approval ? (
        <Board approval={approval} events={events} now={now} />
      ) : (
        <Card>
          <NoLink off={off} onSend={makeLink} pending={make.isPending} />
        </Card>
      )}
      <ChangeRequestDialog
        open={changing}
        onClose={() => setChanging(false)}
        order={order}
        onWhatsApp={whatsapp.sendLink}
      />
    </div>
  );
}
