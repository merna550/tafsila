"use client";
/** The portfolio card wired to its data: the list, remove, move, and the pick dialog. */
import { MAX_PORTFOLIO_ITEMS } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { PickDialogView } from "./components/PickDialog";
import { PortfolioCard } from "./components/PortfolioCard";
import { usePickDialog } from "./hooks/use-pick-dialog";
import {
  usePortfolio,
  usePortfolioCandidates,
  useRemovePortfolioItem,
  useReorderPortfolio,
} from "./hooks/use-portfolio";
import type { PickTarget } from "./model/pick-selection";

/**
 * The pick dialog wired to the candidates and the state hook.
 *
 * @param props - How many photos fit and the close handler.
 * @returns The dialog.
 */
function PickDialog({ room, onClose }: Readonly<{ room: number; onClose: () => void }>): ReactElement {
  const locale = useLocale() as AppLocale;
  const candidates = usePortfolioCandidates(true);
  const orders = candidates.data ?? [];
  const targets: PickTarget[] = orders.flatMap((order) =>
    order.photos.map((photo): PickTarget => ({ kind: "order", orderId: order.orderId, index: photo.index })),
  );
  const state = usePickDialog(room, targets, onClose);
  return (
    <PickDialogView
      onClose={onClose}
      dir={DIRECTION[locale]}
      orders={orders}
      loading={candidates.isPending}
      failed={candidates.isError}
      room={room}
      state={state}
    />
  );
}

/**
 * Renders the card and the dialog.
 *
 * @returns The portfolio section.
 */
export function PortfolioSection(): ReactElement {
  const t = useTranslations("workshopProfile.portfolio");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const portfolio = usePortfolio();
  const remove = useRemovePortfolioItem();
  const reorder = useReorderPortfolio();
  const [picking, setPicking] = useState(false);
  const items = portfolio.data ?? [];
  /**
   * Moves an item one place and saves the new order.
   *
   * @param index - Position of the item
   * @param step - -1 for earlier, 1 for later
   */
  const move = (index: number, step: -1 | 1): void => {
    const ids = items.map((item) => item.id);
    const [moved] = ids.splice(index, 1);
    if (moved === undefined) return;
    ids.splice(index + step, 0, moved);
    reorder.mutate(ids, { onError: (error) => handleError(error, "action") });
  };
  return (
    <>
      {portfolio.isError ? <p role="alert">{t("loadFailed")}</p> : null}
      <PortfolioCard
        items={items}
        busy={remove.isPending || reorder.isPending}
        onAdd={() => setPicking(true)}
        onMove={move}
        onRemove={(id) =>
          remove.mutate(id, {
            onSuccess: () => showToast({ title: t("removed"), tone: "success" }),
            onError: (error) => handleError(error, "action"),
          })
        }
      />
      {picking ? (
        <PickDialog
          room={Math.max(0, MAX_PORTFOLIO_ITEMS - items.length)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}
