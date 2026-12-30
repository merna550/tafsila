"use client";
/** Panel of the "from one of my designs" card: a title search and a compact grid; opening a design goes to the pattern page. */
import { Button, Input, Reveal, SearchIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { EditorLink, toDesignRow, useDesigns, type DesignRow } from "@/entities/design";
import { ImportedDrawings } from "@/features/pattern-import";
import { DataState } from "@/shared/data-state";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { Link, type AppLocale } from "@/shared/i18n";
import { OptionIllustration } from "../illustrations";

/**
 * Renders one design as a card that opens it.
 *
 * @param props - The row.
 * @param props.row - The design to show.
 * @returns A list item.
 */
function DesignCard({ row }: Readonly<{ row: DesignRow }>): ReactElement {
  const t = useTranslations("designPicker.start");
  const category = useTranslations("designPicker.category");
  return (
    <li className="flex flex-col">
      <Link
        href={`/designs/${row.id}`}
        className="lift press flex items-center gap-3 rounded-lg border border-line bg-surface p-3 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span className="flex size-16 shrink-0 items-center justify-center text-primary">
          <OptionIllustration path="category" value={row.category} />
        </span>
        <span className="flex min-w-0 flex-col">
          <strong className="break-words text-base font-semibold text-text">{row.title}</strong>
          <span className="text-sm text-muted">
            {category(row.category)} · {row.updated}
          </span>
          <span className="text-sm font-semibold text-primary">{t("libraryPanel.open")}</span>
        </span>
      </Link>
      {row.currentVersionId === null ? null : (
        <span className="px-3">
          <EditorLink designId={row.id} versionId={row.currentVersionId} title={row.title} />
        </span>
      )}
    </li>
  );
}

/**
 * Loads the user's designs and shows them as selectable cards with a search, with the imported files below.
 *
 * @returns The panel.
 */
export function DesignLibraryPanel(): ReactElement {
  const t = useTranslations("designPicker.start");
  const locale = useLocale() as AppLocale;
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim());
  const list = useDesigns({ q });
  const rows = useMemo(
    () => list.designs.map((design) => toDesignRow(design, new Date(), locale)),
    [list.designs, locale],
  );
  const searching = q !== "" || text.trim() !== "";
  return (
    <Reveal className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-text">{t("libraryPanel.title")}</h2>
      <div className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-muted" />
        <Input
          type="search"
          aria-label={t("libraryPanel.search")}
          placeholder={t("libraryPanel.search")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="ps-10"
        />
      </div>
      <DataState
        isPending={list.isPending}
        error={list.error}
        isEmpty={rows.length === 0}
        onRetry={list.refetch}
        skeleton="cards"
        emptyTitle={searching ? t("libraryPanel.noResults") : t("libraryPanel.empty")}
      >
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <DesignCard key={row.id} row={row} />
          ))}
        </ul>
        {list.hasMore ? (
          <Button variant="secondary" onClick={list.loadMore} disabled={list.isLoadingMore}>
            {list.isLoadingMore ? t("libraryPanel.loadingMore") : t("libraryPanel.loadMore")}
          </Button>
        ) : null}
      </DataState>
      <ImportedDrawings />
    </Reveal>
  );
}
