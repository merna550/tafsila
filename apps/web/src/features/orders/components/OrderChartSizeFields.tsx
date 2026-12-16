"use client";
/** The "ready size from a chart" choice of the order form: a chart, one of its sizes and at most one value to change (FR-WS-07). */
import { MEASUREMENT_FIELDS, type MeasurementField } from "@tafsila/schemas";
import { formatCm } from "@tafsila/utils";
import { FormField, Input, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useSizeChart, useSizeCharts } from "@/features/size-charts";
import type { OrderFormValues } from "../model/order-form.schema";

/** Props for {@link OrderChartSizeFields}. */
interface OrderChartSizeFieldsProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** Translates a schema message key, or passes API text through. */
  readonly text: (message: string | undefined) => string | undefined;
}

/**
 * Renders the chart and size pickers.
 *
 * @param props - The form, the direction and the error translator.
 * @returns The two pickers side by side.
 */
function ChartAndSize({ form, dir, text }: Readonly<OrderChartSizeFieldsProps>): ReactElement {
  const t = useTranslations("orders.form");
  const charts = useSizeCharts();
  const chartId = form.watch("chartId");
  const chart = useSizeChart(chartId);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={t("chart")}>
        {(control) => (
          <Controller
            control={form.control}
            name="chartId"
            render={({ field }) => (
              <Select
                {...control}
                dir={dir}
                placeholder={t("chartPlaceholder")}
                options={(charts.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                value={field.value === "" ? undefined : field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("chartSize", "");
                  form.setValue("overrideField", "");
                  form.setValue("overrideCm", "");
                }}
              />
            )}
          />
        )}
      </FormField>
      <FormField label={t("chartSize")} error={text(form.formState.errors.chartSize?.message)}>
        {(control) => (
          <Controller
            control={form.control}
            name="chartSize"
            render={({ field }) => (
              <Select
                {...control}
                dir={dir}
                disabled={chartId === ""}
                placeholder={t("chartSizePlaceholder")}
                options={(chart.data?.sizeOrder ?? []).map((size) => ({ value: size, label: size }))}
                value={field.value === "" ? undefined : field.value}
                onValueChange={field.onChange}
              />
            )}
          />
        )}
      </FormField>
    </div>
  );
}

/**
 * Renders the one value she may change: which measurement and the new length in centimetres, with the chart's value as a hint.
 *
 * @param props - The form, the direction and the error translator.
 * @returns The two fields side by side.
 */
function OneChange({ form, dir, text }: Readonly<OrderChartSizeFieldsProps>): ReactElement {
  const t = useTranslations("orders.form");
  const tLabels = useTranslations("measurements.labels");
  const unit = useTranslations("measurements")("unit");
  const [chartId, size, field] = form.watch(["chartId", "chartSize", "overrideField"]);
  const chart = useSizeChart(chartId);
  const row = chart.data?.sizes[size] as Record<string, number | undefined> | undefined;
  const current = field === "" ? undefined : row?.[field];
  const errors = form.formState.errors;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={t("overrideField")}>
        {(control) => (
          <Controller
            control={form.control}
            name="overrideField"
            render={({ field: f }) => (
              <Select
                {...control}
                dir={dir}
                disabled={size === ""}
                placeholder={t("overrideNone")}
                options={[
                  { value: "none", label: t("overrideNone") },
                  ...MEASUREMENT_FIELDS.map((key: MeasurementField) => ({ value: key, label: tLabels(key) })),
                ]}
                value={f.value === "" ? undefined : f.value}
                onValueChange={(value) => {
                  f.onChange(value === "none" ? "" : value);
                  if (value === "none") form.setValue("overrideCm", "");
                }}
              />
            )}
          />
        )}
      </FormField>
      <FormField
        label={t("overrideValue", { unit })}
        hint={current === undefined ? undefined : t("overrideChartValue", { value: formatCm(current), unit })}
        error={text(errors.overrideCm?.message)}
      >
        {(control) => (
          <Input
            inputMode="decimal"
            autoComplete="off"
            disabled={field === ""}
            {...control}
            {...form.register("overrideCm")}
          />
        )}
      </FormField>
    </div>
  );
}

/**
 * Renders the chart, size and change fields.
 *
 * @param props - The form, the direction and the error translator.
 * @returns The field group.
 */
export function OrderChartSizeFields(props: Readonly<OrderChartSizeFieldsProps>): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <ChartAndSize {...props} />
      <OneChange {...props} />
    </div>
  );
}
