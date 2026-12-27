"use client";
/** Picker for the fabric or lining text of an order: type freely, or pick an item from stock, or add one to stock without leaving the form. */
import type { StockItem } from "@tafsila/schemas";
import { Combobox, type ComboboxOption, type FormFieldControlProps } from "@tafsila/ui";
import { stockItemLabel } from "@tafsila/utils";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { AddItemDialog } from "./AddItemDialog";
import { useStockItems } from "./hooks/use-stock";
import { addRowName, filterStockItems } from "./model/picker-options";
import { useQuantityText } from "./model/quantity-text";

/** What the picker reports: the text for the order and the item it came from (null when typed by hand). */
export interface StockPick {
  /** The fabric or lining text. */
  readonly text: string;
  /** The stock item picked, or null. */
  readonly itemId: string | null;
}

/** Props for {@link StockItemPicker}. */
export interface StockItemPickerProps {
  /** The id and ARIA attributes from the surrounding `FormField`. */
  readonly control: FormFieldControlProps;
  /** Which items to offer. */
  readonly kind: "fabric" | "lining";
  /** The text in the field. */
  readonly text: string;
  /** The item the text was picked from, or "" / null when typed by hand. */
  readonly itemId: string | null;
  /** Called when the person types (item cleared) or picks or adds an item. */
  readonly onChange: (pick: StockPick) => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The "From stock · 3 m left" line under a linked field.
 *
 * @param props - The linked item, if it is still in the list.
 * @param props.item - The item, or undefined when archived or unknown.
 * @returns The line.
 */
function FromStockLine({ item }: Readonly<{ item: StockItem | undefined }>): ReactElement {
  const t = useTranslations("stock.picker");
  const quantity = useQuantityText();
  return (
    <p className="text-sm text-muted">
      {item ? t("fromStockLeft", { quantity: quantity(item) }) : t("fromStock")}
    </p>
  );
}

/**
 * Renders the field. If the stock cannot be read the field is plain text and never blocks saving the order.
 *
 * @param props - Field attributes, kind, text, linked item and the change handler.
 * @returns The field with its list, the link line and the add dialog when open.
 */
export function StockItemPicker({
  control,
  kind,
  text,
  itemId,
  onChange,
  dir,
}: Readonly<StockItemPickerProps>): ReactElement {
  const t = useTranslations("stock.picker");
  const quantity = useQuantityText();
  const stock = useStockItems(kind, "");
  const [adding, setAdding] = useState<string | null>(null);
  const items = stock.data;
  const matches = items ? filterStockItems(items, text) : [];
  const newName = items ? addRowName(matches, text) : null;
  const options: ComboboxOption[] = matches.map((item) => ({
    value: item.id,
    label: stockItemLabel(item),
    detail: item.quantity > 0 ? t("left", { quantity: quantity(item) }) : t("empty"),
  }));
  return (
    <>
      <Combobox
        {...control}
        dir={dir}
        value={text}
        placeholder={t("placeholder")}
        listLabel={t(kind === "fabric" ? "fabricList" : "liningList")}
        options={options}
        onValueChange={(typed) => onChange({ text: typed, itemId: null })}
        onSelectOption={(option) => onChange({ text: option.label, itemId: option.value })}
        action={
          newName === null
            ? undefined
            : {
                label: newName === "" ? t("add") : t("addNamed", { name: newName }),
                onSelect: () => setAdding(newName),
              }
        }
      />
      {itemId ? <FromStockLine item={items?.find((item) => item.id === itemId)} /> : null}
      {adding === null ? null : (
        <AddItemDialog
          dir={dir}
          initial={{ kind, name: adding }}
          onCreated={(item) => onChange({ text: stockItemLabel(item), itemId: item.id })}
          onClose={() => setAdding(null)}
        />
      )}
    </>
  );
}
