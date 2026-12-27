"use client";
/** Hook behind the add-item dialog: the typed values, the checks and the save. */
import type { StockItem } from "@tafsila/schemas";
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

/** What the dialog may start with and tell back (the order form's picker uses both). */
export interface ItemFormOptions {
  /** Starting kind and name, so "Add «Satin» to stock" opens already filled. */
  readonly initial?: Partial<Pick<ItemValues, "kind" | "name">>;
  /** Runs with the stored item after a successful save, before `onDone`. */
  readonly onCreated?: (item: StockItem) => void;
}

/**
 * Holds the add-item dialog's state.
 *
 * @param onDone - Runs after a successful save.
 * @param options - Starting values and the callback that receives the new item.
 * @returns The state and actions.
 */
export function useItemForm(onDone: () => void, options: Readonly<ItemFormOptions> = {}): ItemForm {
  const t = useTranslations("stock.add");
  const { showToast } = useToast();
  const create = useCreateStockItem();
  const submit = useStockSubmit();
  const [values, setValues] = useState<ItemValues>({ ...EMPTY, ...options.initial });
  const [checked, setChecked] = useState<Built<unknown, ItemField> | null>(null);
  /**
   * Checks the form and sends it.
   */
  const save = async (): Promise<void> => {
    const built = buildItem(values);
    setChecked(built);
    if (!built.ok) return;
    const made: { item?: StockItem } = {};
    const saved = await submit.run(async () => {
      made.item = await create.mutateAsync(built.body);
    });
    if (!saved) return;
    showToast({ title: t("done"), tone: "success" });
    if (made.item) options.onCreated?.(made.item);
    onDone();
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
