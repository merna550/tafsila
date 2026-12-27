"use client";
/** The fabric and lining fields of the order drawer: each is free text, or picked from stock (the stock item is remembered as a link). */
import { FormField } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { StockItemPicker, type StockPick } from "@/features/stock";
import type { OrderFormValues } from "../model/order-form.schema";

/** Props for {@link OrderFabricFields}. */
interface OrderFabricFieldsProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** Translates a schema message key. */
  readonly text: (message: string | undefined) => string | undefined;
}

/** The form fields behind one side. */
const SIDES = {
  fabric: { note: "fabricNote", item: "fabricItemId" },
  lining: { note: "liningNote", item: "liningItemId" },
} as const;

/**
 * One picker bound to its note and item fields of the form.
 *
 * @param props - The form, direction, the side and the error translator.
 * @returns The labelled picker.
 */
function SideField({
  form,
  dir,
  text,
  side,
}: Readonly<OrderFabricFieldsProps & { side: keyof typeof SIDES }>): ReactElement {
  const t = useTranslations("orders.form");
  const { note, item } = SIDES[side];
  const value = useWatch({ control: form.control, name: note });
  const itemId = useWatch({ control: form.control, name: item });
  /**
   * Writes a pick or a typed text into the form.
   *
   * @param pick - The text and the stock item it came from.
   */
  const change = (pick: StockPick): void => {
    form.setValue(note, pick.text, { shouldDirty: true });
    form.setValue(item, pick.itemId ?? "", { shouldDirty: true });
    if (form.formState.errors[note]) form.clearErrors(note);
  };
  return (
    <FormField label={t(note)} error={text(form.formState.errors[note]?.message)}>
      {(control) => (
        <StockItemPicker
          control={control}
          kind={side}
          dir={dir}
          text={value}
          itemId={itemId === "" ? null : itemId}
          onChange={change}
        />
      )}
    </FormField>
  );
}

/**
 * The fabric and lining pickers.
 *
 * @param props - The form, direction and the error translator.
 * @returns The two fields.
 */
export function OrderFabricFields(props: Readonly<OrderFabricFieldsProps>): ReactElement {
  return (
    <>
      <SideField {...props} side="fabric" />
      <SideField {...props} side="lining" />
    </>
  );
}
