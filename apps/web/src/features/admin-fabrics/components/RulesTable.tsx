/** The rule list ordered by priority: the conditions, the effect, the shown reason and the edit and delete actions. */
import type { AdminFabricRule } from "@tafsila/schemas";
import { ActionMenu, Badge, Button, Table, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { pickLocalized, type TextLocale } from "@/features/fabric";
import { DensitySwitch, useTableDensity } from "@/shared/data-table";
import { useDirection } from "@/shared/i18n";
import { pathLabelKey, valueLabelKey } from "../model/condition-builder";
import { effectBounds } from "../model/rule-view";

/** Props of {@link RulesTable}. */
interface RulesTableProps {
  /** The rules, already ordered. */
  readonly rules: readonly AdminFabricRule[];
  /** Interface language. */
  readonly locale: TextLocale;
  /** Asks to edit a rule. */
  readonly onEdit: (rule: AdminFabricRule) => void;
  /** Asks to delete a rule. */
  readonly onDelete: (rule: AdminFabricRule) => void;
}

/** Props of {@link ConditionList}. */
interface ConditionListProps {
  /** The rule's conditions. */
  readonly conditions: AdminFabricRule["when"];
}

/**
 * Describes each condition in words, for example "Skirt type is one of half circle، full circle".
 *
 * @param props - The conditions.
 * @returns The list.
 */
function ConditionList({ conditions }: Readonly<ConditionListProps>): ReactElement {
  const t = useTranslations("admin.fabricRules.form");
  const picker = useTranslations("designPicker");
  return (
    <ul className="flex flex-col gap-1">
      {conditions.map((c) => {
        const path = picker(`paths.${pathLabelKey(c.path)}` as "paths.category");
        const values = (c.values ?? []).map((v) => picker(valueLabelKey(c.path, v) as "category.dress"));
        return (
          <li key={`${c.path}-${c.op}`}>
            {path} {t(`ops.${c.op}`)} {values.join("، ")}
          </li>
        );
      })}
    </ul>
  );
}

/** Props of {@link ActionsCell}. */
interface ActionsCellProps extends Pick<RulesTableProps, "onEdit" | "onDelete"> {
  /** The rule. */
  readonly rule: AdminFabricRule;
}

/**
 * The last cell: the edit button and the menu with delete.
 *
 * @param props - The rule and the handlers.
 * @returns The cell.
 */
function ActionsCell({ rule: r, onEdit, onDelete }: Readonly<ActionsCellProps>): ReactElement {
  const t = useTranslations("admin.fabricRules");
  const dir = useDirection();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="text" onClick={() => onEdit(r)} aria-label={t("editNamed", { id: r.id })}>
        {t("editAction")}
      </Button>
      <ActionMenu
        dir={dir}
        label={t("moreFor", { id: r.id })}
        items={[
          {
            key: "delete",
            label: t("deleteAction"),
            ariaLabel: t("deleteNamed", { id: r.id }),
            onSelect: () => onDelete(r),
            tone: "danger",
          },
        ]}
      />
    </div>
  );
}

/**
 * Describes the rule columns with translated headers.
 *
 * @param props - Language and handlers.
 * @returns The columns, in display order.
 */
function useRuleColumns({
  locale,
  onEdit,
  onDelete,
}: Pick<RulesTableProps, "locale" | "onEdit" | "onDelete">): TableColumn<AdminFabricRule>[] {
  const t = useTranslations("admin.fabricRules");
  const props = useTranslations("fabric.recommend.properties");
  return [
    {
      id: "when",
      header: t("columns.when"),
      card: "title",
      cell: (r) => <ConditionList conditions={r.when} />,
    },
    {
      id: "strength",
      header: t("columns.strength"),
      card: "badge",
      cell: (r) => (
        <Badge tone={r.effect.strength === "must" ? "success" : "info"}>
          {t(`strength.${r.effect.strength}`)}
        </Badge>
      ),
    },
    {
      id: "effect",
      header: t("columns.effect"),
      cell: (r) => (
        <ul className="flex flex-col gap-1">
          {effectBounds(r.effect).map((b) => (
            <li key={b.kind}>
              {t(`bound.${b.kind}`, { property: props(r.effect.property), level: b.shown })}
            </li>
          ))}
        </ul>
      ),
    },
    { id: "priority", header: t("columns.priority"), numeric: true, cell: (r) => r.priority },
    { id: "reason", header: t("columns.reason"), card: "note", cell: (r) => pickLocalized(r.reason, locale) },
    {
      id: "actions",
      header: <span className="sr-only">{t("columns.actions")}</span>,
      card: "actions",
      cell: (r) => <ActionsCell rule={r} onEdit={onEdit} onDelete={onDelete} />,
    },
  ];
}

/**
 * Renders the density switch and the table.
 *
 * @param props - Rules, language and handlers.
 * @returns The table.
 */
export function RulesTable({ rules, locale, onEdit, onDelete }: Readonly<RulesTableProps>): ReactElement {
  const t = useTranslations("admin.fabricRules");
  const columns = useRuleColumns({ locale, onEdit, onDelete });
  const [density] = useTableDensity();
  return (
    <>
      <div className="flex justify-end">
        <DensitySwitch />
      </div>
      <Table
        caption={t("caption")}
        columns={columns}
        rows={rules}
        getRowKey={(r) => r.id}
        narrow="cards"
        density={density}
      />
    </>
  );
}
