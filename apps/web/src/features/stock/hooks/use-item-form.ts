"use client";
/** Hook behind the add-item dialog: the typed values, the checks and the save. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ItemForm } from "../model/form-state";
import { buildItem, type Built, type ItemField, type ItemValues } from "../model/stock-forms";
import { useCreateStockItem } from "./use-stock-mutations";
import { useStockSubmit } from "./use-stock-submit";

/** The form before anything is typed: a fabric counted in metres. */
const EMPTY: ItemValues = {
  kind: "fabric",
  name: "",
  colour: "",
  unit: "cm",
  width: "",
  cost: "",
  location: "",
  lowAt: "",
};

/**
 * Holds the add-item dialog's state.
 *
 * @param onDone - Runs after a successful save.
 * @returns The state and actions.
 */
export function useItemForm(onDone: () => void): ItemForm {
  const t = useTranslations("stock.add");
  const { showToast } = useToast();
  const create = useCreateStockItem();
  const submit = useStockSubmit();
  const [values, setValues] = useState<ItemValues>(EMPTY);
  const [checked, setChecked] = useState<Built<unknown, ItemField> | null>(null);
  /**
   * Checks the form and sends it.
   */
  const save = async (): Promise<void> => {
    const built = buildItem(values);
    setChecked(built);
    if (!built.ok) return;
    if (await submit.run(() => create.mutateAsync(built.body))) {
      showToast({ title: t("done"), tone: "success" });
      onDone();
    }
  };
  return {
    values,
    edit: (patch) => setValues((previous) => ({ ...previous, ...patch })),
    errors: checked && !checked.ok ? checked.errors : {},
    problem: submit.problem,
    pending: create.isPending,
    save,
  };
}
