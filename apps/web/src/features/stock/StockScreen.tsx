"use client";
/** The /stock screen: heading with the summary, the low-stock banner, kind tabs and search, the items table, and the dialogs for adding an item and for purchases, uses and adjustments. */
import type { StockItem, StockSummary } from "@tafsila/schemas";
import { Button, EmptyState, PlusIcon, useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { TableEmptyCard } from "@/shared/data-table";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { AddItemDialog } from "./AddItemDialog";
import { LowStockBanner } from "./components/LowStockBanner";
import { MovementDialog, type MovementKind } from "./MovementDialog";
import { StockHeading } from "./components/StockHeading";
import type { StockOrderOption } from "./components/StockOrderOption";
import { StockTable, type StockAction } from "./components/StockTable";
import { StockToolbar } from "./components/StockToolbar";
import { useStockItems, useStockSummary } from "./hooks/use-stock";
import type { StockKindFilter } from "./model/stock-kind";
import { useArchiveStockItem } from "./hooks/use-stock-mutations";

/** Props for {@link StockScreen}. */
export interface StockScreenProps {
  /** The orders a use can be put on (loaded by the orders feature, which this one must not import). */
  readonly orders: readonly StockOrderOption[];
}

/** Which dialog is open: none, the add form, or a movement (on a chosen item, or one to pick). */
type OpenDialog =
  null | { readonly type: "add" } | { readonly type: MovementKind; readonly item?: StockItem };

/** Props for {@link HeaderButtons}. */
interface HeaderButtonsProps {
  readonly onPurchase: () => void;
  readonly onAdd: () => void;
}

/**
 * The "log a purchase" and "add item" buttons of the heading.
 *
 * @param props - The two handlers.
 * @returns The buttons.
 */
function HeaderButtons({ onPurchase, onAdd }: Readonly<HeaderButtonsProps>): ReactElement {
  const t = useTranslations("stock");
  return (
    <>
      <Button variant="secondary" onClick={onPurchase}>
        {t("logPurchase")}
      </Button>
      <Button onClick={onAdd}>
        <PlusIcon className="size-5" aria-hidden="true" />
        {t("addItem")}
      </Button>
    </>
  );
}

/**
 * Keeps the open dialog and the row-button handler (a row button opens a dialog, or hides the item).
 *
 * @returns The dialog state, its setter and the handler.
 */
function useStockDialogs(): {
  readonly dialog: OpenDialog;
  readonly setDialog: (dialog: OpenDialog) => void;
  readonly onAction: (action: StockAction, item: StockItem) => void;
} {
  const t = useTranslations("stock");
  const { showToast } = useToast();
  const archive = useArchiveStockItem();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  /**
   * Opens a dialog for the row button, or hides the item.
   *
   * @param action - Which button.
   * @param item - The row's item.
   */
  const onAction = (action: StockAction, item: StockItem): void => {
    if (action === "archive") {
      void archive.mutateAsync(item.id).then(() => showToast({ title: t("archived"), tone: "success" }));
    } else {
      setDialog({ type: action, item });
    }
  };
  return { dialog, setDialog, onAction };
}

/** Props for {@link OpenDialogs}. */
interface OpenDialogsProps {
  readonly dialog: OpenDialog;
  readonly orders: readonly StockOrderOption[];
  readonly onClose: () => void;
}

/**
 * Renders whichever dialog is open.
 *
 * @param props - The dialog state, the orders and the close handler.
 * @returns The dialog, or nothing.
 */
function OpenDialogs({ dialog, orders, onClose }: Readonly<OpenDialogsProps>): ReactElement | null {
  const dir = DIRECTION[useLocale() as AppLocale];
  const everything = useStockItems("all", "");
  if (dialog === null) return null;
  if (dialog.type === "add") return <AddItemDialog onClose={onClose} dir={dir} />;
  return (
    <MovementDialog
      kind={dialog.type}
      item={dialog.item}
      items={everything.data ?? []}
      orders={orders}
      onClose={onClose}
      dir={dir}
    />
  );
}

/** Props for {@link StockBody}. */
interface StockBodyProps {
  readonly firstVisit: boolean;
  readonly onAction: (action: StockAction, item: StockItem) => void;
  readonly onAdd: () => void;
  readonly total: number | null;
}

/**
 * The tabs, the search and the list with its loading, empty and error states.
 *
 * @param props - Whether the account is empty, the handlers and the item count.
 * @returns The body.
 */
function StockBody({ firstVisit, onAction, onAdd, total }: Readonly<StockBodyProps>): ReactElement {
  const t = useTranslations("stock");
  const [kind, setKind] = useState<StockKindFilter>("all");
  const [text, setText] = useState("");
  const list = useStockItems(kind, useDebouncedValue(text.trim()));
  const items = list.data ?? [];
  const toolbar = <StockToolbar kind={kind} onKind={setKind} text={text} onText={setText} total={total} />;
  return (
    <>
      <DataState
        isPending={list.isPending}
        error={list.error}
        isEmpty={firstVisit}
        onRetry={() => void list.refetch()}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
        emptyAction={<Button onClick={onAdd}>{t("empty.action")}</Button>}
      >
        {items.length === 0 ? (
          <TableEmptyCard toolbar={toolbar}>
            <EmptyState title={t("noResults.title")} description={t("noResults.description")} />
          </TableEmptyCard>
        ) : (
          <StockTable items={items} toolbar={toolbar} onAction={onAction} />
        )}
      </DataState>
    </>
  );
}

/** Props for {@link StockTop}. */
interface StockTopProps extends HeaderButtonsProps {
  readonly summary: StockSummary | undefined;
  /** False on the first visit, when the empty state has its own add button. */
  readonly showActions: boolean;
}

/**
 * The heading with the summary line and the low-stock banner.
 *
 * @param props - The summary (once loaded) and the button handlers.
 * @returns The heading and the banner.
 */
function StockTop({ summary, showActions, onPurchase, onAdd }: Readonly<StockTopProps>): ReactElement {
  return (
    <>
      <StockHeading
        count={summary?.count ?? null}
        low={summary?.lowItems.length ?? 0}
        valuePiastres={summary?.valuePiastres ?? null}
        actions={showActions ? <HeaderButtons onPurchase={onPurchase} onAdd={onAdd} /> : null}
      />
      <LowStockBanner items={summary?.lowItems ?? []} />
    </>
  );
}

/**
 * Loads the summary and composes the screen.
 *
 * @param props - The orders a use can name.
 * @returns The screen.
 */
export function StockScreen({ orders }: Readonly<StockScreenProps>): ReactElement {
  const { dialog, setDialog, onAction } = useStockDialogs();
  const { data } = useStockSummary();
  /**
   * Opens the add-item dialog.
   */
  const add = (): void => {
    setDialog({ type: "add" });
  };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <StockTop
        summary={data}
        showActions={data?.count !== 0}
        onPurchase={() => setDialog({ type: "purchase" })}
        onAdd={add}
      />
      <StockBody firstVisit={data?.count === 0} onAction={onAction} onAdd={add} total={data?.count ?? null} />
      <OpenDialogs dialog={dialog} orders={orders} onClose={() => setDialog(null)} />
    </div>
  );
}
