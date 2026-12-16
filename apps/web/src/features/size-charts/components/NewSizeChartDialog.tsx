"use client";
/** Dialog to start a new chart: name, where it starts from (standard, a copy of hers or a CSV file), naming, base size and the sizes it will have. */
import {
  sizeLabellingSchema,
  type CreateSizeChartInput,
  type SizeLabelling,
  type WorkshopSizeChartItem,
} from "@tafsila/schemas";
import { Button, Dialog, FormField, Input, OptionCardGroup, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useNewChartForm, type NewChartForm, type SourceKind } from "../hooks/use-new-chart-form";

export type { SourceKind };

/** Props for {@link NewSizeChartDialog}. */
interface NewSizeChartDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** The charts she can copy (hers) and the standard one. */
  readonly items: readonly WorkshopSizeChartItem[];
  /** Where the dialog starts. */
  readonly initialSource: SourceKind;
  /** Called with the chart to create. */
  readonly onCreate: (input: CreateSizeChartInput) => void;
  /** True while creating. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** Props of the parts of the form. */
interface PartProps {
  /** The form state. */
  readonly form: NewChartForm;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The "start from" cards and what the chosen one needs (a chart to copy, or a file).
 *
 * @param props - The form and the direction.
 * @returns The fields.
 */
function SourceFields({ form, dir }: Readonly<PartProps>): ReactElement {
  const t = useTranslations("sizeCharts.newDialog");
  return (
    <>
      <OptionCardGroup
        label={t("from")}
        dir={dir}
        value={form.source}
        onValueChange={(value) => form.setSource(value as SourceKind)}
        options={(["standard", "copy", "csv"] as const).map((kind) => ({
          value: kind,
          label: t(`sources.${kind}.title`),
          ...(kind === "copy" && form.own.length === 0 ? { disabledReason: t("sources.copy.hint") } : {}),
        }))}
      />
      <p className="text-sm text-muted">{t(`sources.${form.source}.hint`)}</p>
      {form.source === "copy" ? (
        <FormField label={t("copyOf")}>
          {(control) => (
            <Select
              {...control}
              dir={dir}
              value={form.copyId}
              onValueChange={form.setCopyId}
              options={form.own.map((item) => ({ value: item.id, label: item.name }))}
            />
          )}
        </FormField>
      ) : null}
      {form.source === "csv" ? (
        <FormField
          label={t("file")}
          hint={t("fileHint")}
          error={form.fileProblems > 0 ? t("fileProblem", { count: form.fileProblems }) : undefined}
        >
          {(control) => (
            <Input
              type="file"
              accept=".csv,text/csv"
              {...control}
              onChange={(e) => void e.target.files?.[0]?.text().then(form.setCsv)}
            />
          )}
        </FormField>
      ) : null}
    </>
  );
}

/**
 * The naming and base size selects.
 *
 * @param props - The form and the direction.
 * @returns The two fields.
 */
function LabellingFields({ form, dir }: Readonly<PartProps>): ReactElement {
  const t = useTranslations("sizeCharts.newDialog");
  const bases = [
    { value: "auto", label: t("baseAuto") },
    ...form.sizes.map((size) => ({ value: size, label: size })),
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t("labelling")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={form.labelling}
            onValueChange={(value) => form.setLabelling(value as SizeLabelling)}
            options={sizeLabellingSchema.options.map((value) => ({ value, label: t(`labellings.${value}`) }))}
          />
        )}
      </FormField>
      <FormField label={t("base")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={form.base === "" ? "auto" : form.base}
            onValueChange={(value) => form.setBase(value === "auto" ? "" : value)}
            options={bases}
          />
        )}
      </FormField>
    </div>
  );
}

/**
 * The sizes the chart will have, as chips; the base size is filled.
 *
 * @param props - The form.
 * @param props.form - The form state.
 * @returns The chips.
 */
function SizeChips({ form }: Readonly<{ form: NewChartForm }>): ReactElement {
  const t = useTranslations("sizeCharts.newDialog");
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base font-semibold">{t("sizes")}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t("sizes")}>
        {form.sizes.map((size) => (
          <li
            key={size}
            className={`rounded-md px-4 py-2 text-base font-semibold ${size === form.base ? "bg-primary text-on-primary" : "border border-line bg-surface"}`}
          >
            {size}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t("sizesHint")}</p>
    </div>
  );
}

/**
 * The form inside the dialog; it is mounted only while the dialog is open, so every opening starts clean.
 *
 * @param props - Charts, starting source and handlers.
 * @returns The form.
 */
function NewChartFormBody(props: Readonly<Omit<NewSizeChartDialogProps, "open">>): ReactElement {
  const { onOpenChange, items, initialSource, onCreate, pending, dir } = props;
  const t = useTranslations("sizeCharts.newDialog");
  const form = useNewChartForm(items, initialSource);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.ready) onCreate(form.body);
      }}
    >
      <FormField label={t("name")}>
        {(control) => (
          <Input
            {...control}
            value={form.name}
            placeholder={t("namePlaceholder")}
            onChange={(e) => form.setName(e.target.value)}
          />
        )}
      </FormField>
      <SourceFields form={form} dir={dir} />
      <LabellingFields form={form} dir={dir} />
      <SizeChips form={form} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" disabled={pending || !form.ready}>
          {t("create")}
        </Button>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

/**
 * Renders the new-chart dialog.
 *
 * @param props - Open state, charts, starting source and handlers.
 * @returns The dialog.
 */
export function NewSizeChartDialog({ open, ...rest }: Readonly<NewSizeChartDialogProps>): ReactElement {
  const t = useTranslations("sizeCharts.newDialog");
  return (
    <Dialog
      width="wide"
      open={open}
      onOpenChange={rest.onOpenChange}
      dir={rest.dir}
      title={t("title")}
      closeLabel={t("close")}
    >
      {open ? <NewChartFormBody {...rest} /> : null}
    </Dialog>
  );
}
