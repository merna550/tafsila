"use client";
/** The "measurements" choice of the order form: the chosen client's measurement sets, the newest one picked by default, or none. */
import { FormField, OptionCardGroup, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactElement } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useClientMeasurementSets } from "@/features/clients";
import type { OrderFormValues } from "../model/order-form.schema";
import { OrderChartSizeFields } from "./OrderChartSizeFields";

/** Value of the "no measurements" option (a select item cannot hold an empty value). */
const NONE = "none";

/** The two ways to give a new order measurements: a saved set, or a ready size from a chart. */
type MeasurementsMode = "saved" | "chart";

/** Props for {@link OrderMeasurementsField}. */
interface OrderMeasurementsFieldProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** True when editing: the saved choice is kept, nothing is picked by default. */
  readonly editing: boolean;
  /** Translates a schema message key, or passes API text through. */
  readonly text: (message: string | undefined) => string | undefined;
}

/** Props for {@link SavedSetPicker}. */
interface SavedSetPickerProps extends Pick<OrderMeasurementsFieldProps, "form" | "dir" | "editing"> {
  /** Label of the picker. */
  readonly label: string;
}

/**
 * Renders the picker of the client's saved sets and puts the newest one in it when a new order's client has one.
 *
 * @param props - The form, the direction, whether it is an edit and the label.
 * @returns The field.
 */
function SavedSetPicker({ form, dir, editing, label }: Readonly<SavedSetPickerProps>): ReactElement {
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
    <FormField label={label}>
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

/**
 * Renders the measurements choice: for a new order a saved set or a ready size from a chart, for an edit only the saved sets.
 *
 * @param props - The form, the direction, whether it is an edit and the error translator.
 * @returns The field.
 */
export function OrderMeasurementsField({
  form,
  dir,
  editing,
  text,
}: Readonly<OrderMeasurementsFieldProps>): ReactElement {
  const t = useTranslations("orders.form");
  const [mode, setMode] = useState<MeasurementsMode>("saved");
  if (editing) return <SavedSetPicker form={form} dir={dir} editing label={t("measurements")} />;
  return (
    <div className="flex flex-col gap-3">
      <OptionCardGroup
        label={t("measurements")}
        dir={dir}
        value={mode}
        onValueChange={(next) => {
          setMode(next as MeasurementsMode);
          if (next === "chart") form.setValue("measurementSetId", "");
          else
            for (const key of ["chartId", "chartSize", "overrideField", "overrideCm"] as const)
              form.setValue(key, "");
        }}
        options={[
          { value: "saved", label: t("measurementsSaved") },
          { value: "chart", label: t("measurementsFromChart") },
        ]}
      />
      {mode === "chart" ? (
        <OrderChartSizeFields form={form} dir={dir} text={text} />
      ) : (
        <SavedSetPicker form={form} dir={dir} editing={false} label={t("measurementsPlaceholder")} />
      )}
    </div>
  );
}
