/** The portfolio card: the chosen photos in a grid with remove and move buttons, a tile that opens the pick dialog, and the note that the client is never named. */
import { MAX_PORTFOLIO_ITEMS, type PortfolioItem } from "@tafsila/schemas";
import { Button, Card, CloseIcon, PlusIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link PortfolioCard}. */
export interface PortfolioCardProps {
  readonly items: readonly PortfolioItem[];
  /** Opens the pick dialog. */
  readonly onAdd: () => void;
  readonly onRemove: (id: string) => void;
  /** Moves the item at a position one place (-1 earlier, 1 later). */
  readonly onMove: (index: number, step: -1 | 1) => void;
  /** True while a change is being saved (the buttons wait). */
  readonly busy: boolean;
}

/**
 * One item: the photo with its remove button, and the earlier and later buttons.
 *
 * @param props - The item, its 0-based position, the count and the handlers.
 * @returns The list item.
 */
function Item({
  item,
  index,
  last,
  busy,
  onRemove,
  onMove,
}: Readonly<{
  item: PortfolioItem;
  index: number;
  last: boolean;
  busy: boolean;
  onRemove: (id: string) => void;
  onMove: (index: number, step: -1 | 1) => void;
}>): ReactElement {
  const t = useTranslations("workshopProfile.portfolio");
  const n = index + 1;
  return (
    <li className="flex flex-col gap-1" data-testid="portfolio-item">
      <div className="relative aspect-3/4 overflow-hidden rounded-md bg-primary-soft">
        <img src={item.url} alt={item.caption || t("alt", { n })} className="size-full object-cover" />
        <button
          type="button"
          aria-label={t("remove", { n })}
          disabled={busy}
          onClick={() => onRemove(item.id)}
          className="absolute start-1 top-1 flex size-11 items-center justify-center text-text disabled:opacity-50"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-surface shadow-card">
            <CloseIcon className="size-4" />
          </span>
        </button>
      </div>
      <div className="flex justify-between gap-1 text-sm">
        <button
          type="button"
          aria-label={t("earlier", { n })}
          disabled={busy || index === 0}
          onClick={() => onMove(index, -1)}
          className="min-h-11 min-w-11 rounded-md text-primary disabled:text-muted"
        >
          <span aria-hidden="true" className="rtl:rotate-180">
            ←
          </span>
        </button>
        <button
          type="button"
          aria-label={t("later", { n })}
          disabled={busy || last}
          onClick={() => onMove(index, 1)}
          className="min-h-11 min-w-11 rounded-md text-primary disabled:text-muted"
        >
          <span aria-hidden="true" className="rtl:rotate-180">
            →
          </span>
        </button>
      </div>
    </li>
  );
}

/**
 * Renders the card.
 *
 * @param props - Items and handlers.
 * @returns The card.
 */
export function PortfolioCard({
  items,
  onAdd,
  onRemove,
  onMove,
  busy,
}: Readonly<PortfolioCardProps>): ReactElement {
  const t = useTranslations("workshopProfile.portfolio");
  const full = items.length >= MAX_PORTFOLIO_ITEMS;
  return (
    <Card
      title={
        <span className="flex w-full items-center justify-between gap-3">
          {t("title")}
          <Button type="button" variant="secondary" onClick={onAdd} disabled={full}>
            {t("add")}
          </Button>
        </span>
      }
      className="flex flex-col gap-4"
    >
      {items.length === 0 ? <p className="text-muted">{t("empty")}</p> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="portfolio-grid">
        {items.map((item, index) => (
          <Item
            key={item.id}
            item={item}
            index={index}
            last={index === items.length - 1}
            busy={busy}
            onRemove={onRemove}
            onMove={onMove}
          />
        ))}
        {full ? null : (
          <li>
            <button
              type="button"
              aria-label={t("addTile")}
              onClick={onAdd}
              className="flex aspect-3/4 w-full items-center justify-center rounded-md border border-dashed border-border text-muted"
            >
              <PlusIcon className="size-6" aria-hidden="true" />
            </button>
          </li>
        )}
      </ul>
      <p className="text-sm text-muted">
        {t("count", { count: items.length, max: MAX_PORTFOLIO_ITEMS })} · {t("note")}
      </p>
    </Card>
  );
}
