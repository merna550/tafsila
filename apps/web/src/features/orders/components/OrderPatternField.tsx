"use client";
/** The "pattern" part of the order form: three choices (from my library, from a photo, later) and, for the library, a design and a version picker. */
import { FormField, OptionCardGroup, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useDesigns } from "@/entities/design";
import { useVersions } from "@/features/pattern-versions";
import { Link } from "@/shared/i18n";
import type { OrderFormValues } from "../model/order-form.schema";

/** The three ways to give an order a pattern. */
type PatternMode = "library" | "photo" | "later";

/** Most designs offered in the picker. */
const DESIGN_CHOICES = 50;

/** Props for {@link OrderPatternField}. */
interface OrderPatternFieldProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** Translated error text of the version field, if any. */
  readonly error: string | undefined;
}

/**
 * Renders the design and version pickers of the library choice.
 *
 * @param props - The form, the direction and the error.
 * @returns The two fields.
 */
function LibraryPickers({ form, dir, error }: Readonly<OrderPatternFieldProps>): ReactElement {
  const t = useTranslations("orders.form");
  const designId = form.watch("designId");
  const designs = useDesigns({ limit: DESIGN_CHOICES });
  const versions = useVersions(designId);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={t("design")}>
        {(control) => (
          <Controller
            control={form.control}
            name="designId"
            render={({ field }) => (
              <Select
                {...control}
                dir={dir}
                placeholder={t("designPlaceholder")}
                options={designs.designs.map((d) => ({ value: d.id, label: d.title }))}
                value={field.value === "" ? undefined : field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("patternVersionId", "");
                }}
              />
            )}
          />
        )}
      </FormField>
      <FormField label={t("version")} error={error}>
        {(control) => (
          <Controller
            control={form.control}
            name="patternVersionId"
            render={({ field }) => (
              <Select
                {...control}
                dir={dir}
                disabled={designId === ""}
                placeholder={t("versionPlaceholder")}
                options={versions.versions.map((v) => ({
                  value: v.id,
                  label: t("versionLabel", { n: v.versionNo }),
                }))}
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
 * Renders the pattern choice; "later" clears the link, "from a photo" shows a link to the upload flow.
 *
 * @param props - The form, the direction and the version error.
 * @returns The field group.
 */
export function OrderPatternField(props: Readonly<OrderPatternFieldProps>): ReactElement {
  const { form } = props;
  const t = useTranslations("orders.form");
  const linked = form.getValues("patternVersionId") !== "";
  const [mode, setMode] = useState<PatternMode>(linked ? "library" : "later");
  return (
    <div className="flex flex-col gap-3">
      <OptionCardGroup
        label={t("pattern")}
        dir={props.dir}
        value={mode}
        onValueChange={(next) => {
          setMode(next as PatternMode);
          if (next !== "library") {
            form.setValue("designId", "");
            form.setValue("patternVersionId", "");
          }
        }}
        options={[
          { value: "library", label: `${t("patternLibrary")} · ${t("patternLibraryHint")}` },
          { value: "photo", label: `${t("patternPhoto")} · ${t("patternPhotoHint")}` },
          { value: "later", label: `${t("patternLater")} · ${t("patternLaterHint")}` },
        ]}
      />
      {mode === "library" ? <LibraryPickers {...props} /> : null}
      {mode === "photo" ? (
        <Link href="/designs/new/photos" className="font-semibold text-primary underline">
          {t("patternPhotoLink")}
        </Link>
      ) : null}
    </div>
  );
}
