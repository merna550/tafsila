/** The fabric list: names, the four property meters, the review status and the edit and delete actions. */
import type { AdminFabric } from "@tafsila/schemas";
import { Badge, IconButton, Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { SHOWN_PROPERTIES, fabricAltName, fabricName, type TextLocale } from "@/features/fabric";
import { Link } from "@/shared/i18n";
import { FabricsToolbar, type FabricStatusFilter } from "./FabricsToolbar";
import { LevelBars } from "./LevelBars";

/** Props of {@link FabricsTable}. */
interface FabricsTableProps {
  /** The fabrics. */
  readonly fabrics: readonly AdminFabric[];
  /** Interface language. */
  readonly locale: TextLocale;
  /** Asks to delete a fabric. */
  readonly onDelete: (fabric: AdminFabric) => void;
}

/** Props of {@link NameCell}. */
interface NameCellProps {
  /** The fabric. */
  readonly fabric: AdminFabric;
  /** Interface language. */
  readonly locale: TextLocale;
}

/**
 * The first cell: the name as a link to the editor and the other language's name small under it.
 *
 * @param props - The fabric and the language.
 * @returns The cell.
 */
function NameCell({ fabric, locale }: Readonly<NameCellProps>): ReactElement {
  return (
    <div className="flex flex-col">
      <Link
        href={`/admin/fabrics/${fabric.id}`}
        className="flex min-h-11 items-center font-semibold text-text hover:underline"
      >
        {fabricName(fabric, locale)}
      </Link>
      <span dir="ltr" className="text-start text-sm text-muted">
        {fabricAltName(fabric, locale)}
      </span>
    </div>
  );
}

/** Props of {@link ActionsCell}. */
interface ActionsCellProps extends Pick<FabricsTableProps, "locale" | "onDelete"> {
  /** The fabric. */
  readonly fabric: AdminFabric;
}

/**
 * The last cell: the edit link and the menu with delete.
 *
 * @param props - The fabric, the language and the delete handler.
 * @returns The cell.
 */
function ActionsCell({ fabric: f, locale, onDelete }: Readonly<ActionsCellProps>): ReactElement {
  const t = useTranslations("admin.fabrics");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/admin/fabrics/${f.id}`}
        className="flex min-h-11 items-center font-semibold text-primary underline"
      >
        {t("edit")}
      </Link>
      <IconButton label={t("deleteNamed", { name: fabricName(f, locale) })} onClick={() => onDelete(f)}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
        </svg>
      </IconButton>
    </div>
  );
}

/**
 * Describes the fabric columns with translated headers.
 *
 * @param props - Language and the delete handler.
 * @returns The columns, in display order.
 */
function useFabricColumns({
  locale,
  onDelete,
}: Pick<FabricsTableProps, "locale" | "onDelete">): TableColumn<AdminFabric>[] {
  const t = useTranslations("admin.fabrics");
  const labels = useTranslations("fabric.recommend.properties");
  const properties = SHOWN_PROPERTIES.map((name): TableColumn<AdminFabric> => ({
    id: name,
    header: labels(name),
    cell: (f) => (
      <>
        <LevelBars level={f.properties[name] + 1} />
        <span className="sr-only">{t("levelOf", { level: f.properties[name] + 1 })}</span>
      </>
    ),
  }));
  return [
    {
      id: "name",
      header: t("columns.fabric"),
      rowHeader: true,
      card: "title",
      sortValue: (f) => fabricName(f, locale),
      cell: (f) => <NameCell fabric={f} locale={locale} />,
    },
    ...properties,
    {
      id: "status",
      header: t("columns.status"),
      card: "badge",
      cell: (f) => (
        <Badge tone={f.isDraft ? "warning" : "success"}>
          {t(f.isDraft ? "status.draft" : "status.reviewed")}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("columns.actions")}</span>,
      card: "actions",
      cell: (f) => <ActionsCell fabric={f} locale={locale} onDelete={onDelete} />,
    },
  ];
}

/**
 * Renders the density switch and the table, sortable by name.
 *
 * @param props - Fabrics, language and the delete handler.
 * @returns The table.
 */
export function FabricsTable({ fabrics, locale, onDelete }: Readonly<FabricsTableProps>): ReactElement {
  const t = useTranslations("admin.fabrics");
  const columns = useFabricColumns({ locale, onDelete });
  const [text, setText] = useState("");
  const [status, setStatus] = useState<FabricStatusFilter>("all");
  const shown = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return fabrics.filter(
      (f) =>
        (status === "all" || (status === "draft") === f.isDraft) &&
        (needle === "" ||
          `${fabricName(f, locale)} ${fabricAltName(f, locale)}`.toLowerCase().includes(needle)),
    );
  }, [fabrics, locale, text, status]);
  const { sort, sortedRows } = useTableSort(columns, shown, locale);
  return (
    <section className="flex flex-col gap-4 rounded-lg bg-surface p-4 shadow-card">
      <FabricsToolbar text={text} onTextChange={setText} status={status} onStatusChange={setStatus} />
      <Table
        caption={t("caption")}
        columns={columns}
        rows={sortedRows}
        getRowKey={(f) => f.id}
        look="plain"
        narrow="cards"
        sort={sort}
        className="-mx-4 -mb-4 [&_thead]:bg-background"
      />
    </section>
  );
}
