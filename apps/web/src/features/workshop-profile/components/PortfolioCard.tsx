/** The portfolio card: a bento of the first five photos (one large, four small) with remove buttons, the add button, and the note that the client is never named. */
import { MAX_PORTFOLIO_ITEMS, type PortfolioItem } from "@tafsila/schemas";
import { Button, PhotoRemoveButton } from "@tafsila/ui";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Photos the bento shows. */
const SHOWN = 5;
/** Soft fills of the tiles while a photo loads and behind a transparent one. */
const TILE_FILLS = [
  "bg-accent-soft",
  "bg-primary-soft",
  "bg-warning-soft",
  "bg-success-soft",
  "bg-danger-soft",
] as const;

/** Props for {@link PortfolioCard}. */
export interface PortfolioCardProps {
  readonly items: readonly PortfolioItem[];
  /** Opens the pick dialog. */
  readonly onAdd: () => void;
  readonly onRemove: (id: string) => void;
  /** True while a change is being saved (the buttons wait). */
  readonly busy: boolean;
}

/**
 * One tile: the photo, its caption chip and the remove button.
 *
 * @param props - The item, its position and the handlers.
 * @returns The tile.
 */
function Tile({
  item,
  index,
  busy,
  onRemove,
}: Readonly<{
  item: PortfolioItem;
  index: number;
  busy: boolean;
  onRemove: (id: string) => void;
}>): ReactElement {
  const t = useTranslations("workshopProfile.portfolio");
  const n = index + 1;
  return (
    <li
      data-testid="portfolio-item"
      className={`relative overflow-hidden rounded-lg ${TILE_FILLS[index % TILE_FILLS.length]} ${index === 0 ? "col-span-2 row-span-2 min-h-72" : "h-36 sm:h-44"}`}
    >
      <img
        src={item.url}
        alt={item.caption || t("alt", { n })}
        className="absolute inset-0 size-full object-cover"
      />
      {item.caption ? (
        <span className="absolute bottom-2 end-2 rounded-md bg-surface px-2 py-1 text-sm font-medium">
          {item.caption}
        </span>
      ) : null}
      <PhotoRemoveButton label={t("remove", { n })} disabled={busy} onClick={() => onRemove(item.id)} />
    </li>
  );
}

/**
 * Renders the card.
 *
 * @param props - Items and handlers.
 * @returns The card.
 */
export function PortfolioCard({ items, onAdd, onRemove, busy }: Readonly<PortfolioCardProps>): ReactElement {
  const t = useTranslations("workshopProfile.portfolio");
  const format = useFormatter();
  const shown = items.slice(0, SHOWN);
  const full = items.length >= MAX_PORTFOLIO_ITEMS;
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold">{t("title")}</h3>
        <Button type="button" variant="secondary" onClick={onAdd} disabled={full}>
          <span aria-hidden="true">+</span> {t("add")}
        </Button>
      </div>
      {items.length === 0 ? <p className="text-muted">{t("empty")}</p> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="portfolio-grid">
        {shown.map((item, index) => (
          <Tile key={item.id} item={item} index={index} busy={busy} onRemove={onRemove} />
        ))}
      </ul>
      <p className="text-sm text-muted">
        {t("count", { count: format.number(items.length), max: format.number(MAX_PORTFOLIO_ITEMS) })} ·{" "}
        {t("note")}
      </p>
    </section>
  );
}
