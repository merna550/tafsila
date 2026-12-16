"use client";
/** Hook behind the movement dialog: the typed values, the chosen item, the checks and the save. */
import type { StockItem } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { MovementForm, MovementKind } from "../model/form-state";
import { buildMovement, type Built, type MovementField, type MovementValues } from "../model/stock-forms";
import { useAddMovement } from "./use-stock-mutations";
import { useStockSubmit } from "./use-stock-submit";

export type { MovementKind };

/** Inputs of {@link useMovementForm}. */
export interface MovementFormOptions {
  /** Purchase, use on an order, or adjustment. */
  readonly kind: MovementKind;
  /** The item when it is already chosen. */
  readonly item?: StockItem;
  /** Items to pick from when none is chosen. */
  readonly items: readonly StockItem[];
  /** The order when it is already chosen. */
  readonly fixedOrderId?: string;
  /** Runs after a successful save. */
  readonly onDone: () => void;
}

/**
 * Holds the movement dialog's state.
 *
 * @param options - Kind, item or choices, the fixed order and the success callback.
 * @returns The state and actions.
 */
export function useMovementForm(options: Readonly<MovementFormOptions>): MovementForm {
  const { kind, item, items, fixedOrderId, onDone } = options;
  const t = useTranslations("stock.movement");
  const { showToast } = useToast();
  const add = useAddMovement();
  const submit = useStockSubmit();
  const [chosen, setChosen] = useState(item?.id ?? "");
  const [values, setValues] = useState<MovementValues>({
    quantity: "",
    cost: "",
    note: "",
    orderId: fixedOrderId ?? "",
  });
  const [checked, setChecked] = useState<Built<unknown, MovementField> | null>(null);
  const target = item ?? items.find((candidate) => candidate.id === chosen);
  /**
   * Checks the form and sends it.
   */
  const save = async (): Promise<void> => {
    const built = buildMovement(kind, target?.unit ?? "cm", values, true);
    setChecked(built);
    if (!built.ok || !target) return;
    if (await submit.run(() => add.mutateAsync({ itemId: target.id, input: built.body }))) {
      showToast({ title: t(`done.${kind}`), tone: "success" });
      onDone();
    }
  };
  return {
    values,
    edit: (patch) => {
      setValues((previous) => ({ ...previous, ...patch }));
      submit.clear();
    },
    chosen,
    setChosen,
    target,
    errors: checked && !checked.ok ? checked.errors : {},
    problem: submit.problem,
    pending: add.isPending,
    save,
  };
}
