/** The fabric list: names, the four property meters, the review status and the edit and delete actions. */
import type { AdminFabric } from "@tafsila/schemas";
import { ActionMenu, Badge, Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { LevelDots, SHOWN_PROPERTIES, fabricAltName, fabricName, type TextLocale } from "@/features/fabric";
import { DensitySwitch, useTableDensity } from "@/shared/data-table";
import { Link, useDirection } from "@/shared/i18n";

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
  const dir = useDirection();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/admin/fabrics/${f.id}`}
        className="flex min-h-11 items-center font-semibold text-primary underline"
      >
        {t("edit")}
      </Link>
      <ActionMenu
        dir={dir}
        label={t("moreFor", { name: fabricName(f, locale) })}
        items={[
          {
            key: "delete",
            label: t("deleteAction"),
            ariaLabel: t("deleteNamed", { name: fabricName(f, locale) }),
            onSelect: () => onDelete(f),
            tone: "danger",
          },
        ]}
      />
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
        <LevelDots filled={f.properties[name] + 1} />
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
  const { sort, sortedRows } = useTableSort(columns, fabrics, locale);
  const [density] = useTableDensity();
  return (
    <>
      <div className="flex justify-end">
        <DensitySwitch />
      </div>
      <Table
        caption={t("caption")}
        columns={columns}
        rows={sortedRows}
        getRowKey={(f) => f.id}
        narrow="cards"
        density={density}
        sort={sort}
      />
    </>
  );
}
