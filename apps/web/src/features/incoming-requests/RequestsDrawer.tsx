"use client";
/** The requests drawer: one card per new request from the workshop's link, with accept and price, ask on WhatsApp and decline, and the link with a copy button in the footer. */
import type { IncomingRequest } from "@tafsila/schemas";
import { Sheet, Spinner, useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { AcceptRequestDialog } from "./AcceptRequestDialog";
import { DeclineRequestDialog } from "./components/DeclineRequestDialog";
import { RequestCard } from "./components/RequestCard";
import { RequestLinkFooter } from "./components/RequestLinkFooter";
import { useDeclineRequest } from "./hooks/use-request-actions";
import { useRequestLink } from "./hooks/use-request-link";
import { useRequestWhatsApp } from "./hooks/use-request-whatsapp";
import { useRequests } from "./hooks/use-requests";

/** Props for {@link RequestsDrawer}. */
export interface RequestsDrawerProps {
  /** Whether the drawer is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** Public request links are on in this environment (the page reads REQUEST_LINK_PUBLIC_ENABLED); the footer link is hidden when they are off. */
  readonly requestLinkAvailable: boolean;
}

/** Which dialog is open and for which request. */
type Acting = { readonly kind: "accept" | "decline"; readonly request: IncomingRequest } | null;

/**
 * The body: the cards, the loading state, or the empty state.
 *
 * @param props - The requests and the three actions.
 * @returns The list.
 */
function RequestList({
  requests,
  loading,
  onAct,
  onAsk,
}: Readonly<{
  requests: readonly IncomingRequest[];
  loading: boolean;
  onAct: (kind: "accept" | "decline", request: IncomingRequest) => void;
  onAsk: (request: IncomingRequest) => void;
}>): ReactElement {
  const t = useTranslations("requests");
  const [now] = useState(() => new Date());
  if (loading) return <Spinner label={t("loading")} />;
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 py-12 text-center">
        <p className="text-lg font-bold text-text">{t("empty.title")}</p>
        <p className="text-sm text-muted">{t("empty.description")}</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {requests.map((request) => (
        <RequestCard
          key={request.id}
          request={request}
          now={now}
          onAccept={() => onAct("accept", request)}
          onAsk={() => onAsk(request)}
          onDecline={() => onAct("decline", request)}
        />
      ))}
    </ul>
  );
}

/**
 * The decline flow: declines the request being declined, then opens the polite message when asked.
 *
 * @param acting - The open dialog, if any.
 * @param onDone - Closes the dialog.
 * @returns The pending flag and the confirm action.
 */
function useDeclineFlow(
  acting: Acting,
  onDone: () => void,
): { pending: boolean; confirm: (withMessage: boolean) => Promise<void> } {
  const t = useTranslations("requests.decline");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const whatsapp = useRequestWhatsApp();
  const decline = useDeclineRequest();
  return {
    pending: decline.isPending,
    confirm: async (withMessage) => {
      if (acting?.kind !== "decline") return;
      const { request } = acting;
      try {
        await decline.mutateAsync(request.id);
        showToast({ title: t("done"), tone: "success" });
        onDone();
        if (withMessage) whatsapp.decline(request);
      } catch (error) {
        handleError(error, "action");
      }
    },
  };
}

/**
 * Renders the drawer and the dialog of the request being accepted or declined.
 *
 * @param props - Open state and the public-links flag.
 * @returns The drawer.
 */
export function RequestsDrawer({
  open,
  onOpenChange,
  requestLinkAvailable,
}: Readonly<RequestsDrawerProps>): ReactElement {
  const t = useTranslations("requests");
  const dir = DIRECTION[useLocale() as AppLocale];
  const requests = useRequests();
  const link = useRequestLink(requestLinkAvailable);
  const whatsapp = useRequestWhatsApp();
  const [acting, setActing] = useState<Acting>(null);
  const decline = useDeclineFlow(acting, () => setActing(null));
  const items = requests.data?.items ?? [];
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        side="start"
        width="wide"
        dir={dir}
        title={t("title")}
        description={t("subtitle", { count: requests.data?.newCount ?? 0 })}
        closeLabel={t("close")}
        footer={link ? <RequestLinkFooter link={link.text} onCopy={() => void link.copy()} /> : undefined}
      >
        <RequestList
          requests={items}
          loading={requests.isPending}
          onAct={(kind, request) => setActing({ kind, request })}
          onAsk={whatsapp.ask}
        />
      </Sheet>
      {acting?.kind === "accept" ? (
        <AcceptRequestDialog request={acting.request} onClose={() => setActing(null)} />
      ) : null}
      {acting?.kind === "decline" ? (
        <DeclineRequestDialog
          request={acting.request}
          pending={decline.pending}
          onConfirm={(withMessage) => void decline.confirm(withMessage)}
          onClose={() => setActing(null)}
        />
      ) : null}
    </>
  );
}
