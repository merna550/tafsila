"use client";
/** The "measurements" choice of the order form: the chosen client's measurement sets, the newest one picked by default, or none. */
import { FormField, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, type ReactElement } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useClientMeasurementSets } from "@/features/clients";
import type { OrderFormValues } from "../model/order-form.schema";

/** Value of the "no measurements" option (a select item cannot hold an empty value). */
const NONE = "none";

/** Props for {@link OrderMeasurementsField}. */
interface OrderMeasurementsFieldProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** True when editing: the saved choice is kept, nothing is picked by default. */
  readonly editing: boolean;
}

/**
 * Renders the picker and puts the client's newest set in it when a new order's client has one.
 *
 * @param props - The form, the direction and whether it is an edit.
 * @returns The field.
 */
export function OrderMeasurementsField({
  form,
  dir,
  editing,
}: Readonly<OrderMeasurementsFieldProps>): ReactElement {
  const t = useTranslations("orders.form");
  const clientId = form.watch("clientId");
  const sets = useClientMeasurementSets(clientId === "" ? null : clientId);
  const items = sets.data?.items ?? [];
  const newest = items[0];
  const { setValue, getValues } = form;
  useEffect(() => {
    if (!editing && newest && getValues("measurementSetId") === "") setValue("measurementSetId", newest.id);
  }, [editing, newest, getValues, setValue]);
  return (
    <FormField label={t("measurements")}>
      {(control) => (
        <Controller
          control={form.control}
          name="measurementSetId"
          render={({ field }) => (
            <Select
              {...control}
              dir={dir}
              disabled={clientId === ""}
              placeholder={t("measurementsPlaceholder")}
              options={[
                ...items.map((set, index) => ({
                  value: set.id,
                  label: index === 0 ? t("measurementsNewest", { label: set.label }) : set.label,
                })),
                { value: NONE, label: t("measurementsNone") },
              ]}
              value={field.value === "" ? NONE : field.value}
              onValueChange={(value) => field.onChange(value === NONE ? "" : value)}
            />
          )}
        />
      )}
    </FormField>
  );
}
