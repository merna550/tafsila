/** The fields of the change-request dialog: price, delivery day, fabric, lining, pattern version and the reason. */
import { FormField, Input, Select, Textarea } from "@tafsila/ui";
import { MAX_CHANGE_REASON } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ChangeRequestValues } from "../model/change-request";

/** Props for {@link ChangeRequestFields}. */
export interface ChangeRequestFieldsProps {
  /** What the fields hold. */
  readonly values: ChangeRequestValues;
  /** Sets one field. */
  readonly onChange: (patch: Partial<ChangeRequestValues>) => void;
  /** Versions of the linked design to choose from (empty when none is linked). */
  readonly versions: readonly { readonly id: string; readonly versionNo: number }[];
  /** Which field is wrong, if any. */
  readonly error: "price" | "reason" | undefined;
  /** Whether to show the error (after the first try to confirm). */
  readonly showError: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** The one-line fields: which value they edit, their label key and input kind. */
const LINE_FIELDS = [
  { name: "price", label: "price", type: "text", mode: "decimal", ltr: true },
  { name: "dueDate", label: "due", type: "date", mode: undefined, ltr: true },
  { name: "fabricNote", label: "fabric", type: "text", mode: undefined, ltr: false },
  { name: "liningNote", label: "lining", type: "text", mode: undefined, ltr: false },
] as const;

/**
 * The version picker, shown only when the order's design has versions.
 *
 * @param props - Versions, value and handlers.
 * @param props.versions - Versions to choose from.
 * @param props.value - Chosen id or "".
 * @param props.onChange - Sets the id.
 * @param props.dir - Page direction.
 * @returns The field, or null.
 */
function VersionField({
  versions,
  value,
  onChange,
  dir,
}: Readonly<{
  versions: ChangeRequestFieldsProps["versions"];
  value: string;
  onChange: (id: string) => void;
  dir: "rtl" | "ltr";
}>): ReactElement | null {
  const t = useTranslations("orderApproval.change");
  if (versions.length === 0) return null;
  return (
    <FormField label={t("version")}>
      {(control) => (
        <Select
          {...control}
          dir={dir}
          placeholder={t("versionKeep")}
          options={versions.map((v) => ({ value: v.id, label: t("versionOption", { no: v.versionNo }) }))}
          value={value === "" ? undefined : value}
          onValueChange={onChange}
        />
      )}
    </FormField>
  );
}

/**
 * Draws the fields.
 *
 * @param props - Values, setter, versions and error state.
 * @returns The fields.
 */
export function ChangeRequestFields({
  values,
  onChange,
  versions,
  error,
  showError,
  dir,
}: Readonly<ChangeRequestFieldsProps>): ReactElement {
  const t = useTranslations("orderApproval.change");
  return (
    <div className="flex flex-col gap-4">
      {LINE_FIELDS.map((field) => (
        <FormField
          key={field.name}
          label={t(field.label)}
          error={showError && error === "price" && field.name === "price" ? t("priceInvalid") : undefined}
        >
          {(control) => (
            <Input
              {...control}
              type={field.type}
              inputMode={field.mode}
              dir={field.ltr ? "ltr" : undefined}
              value={values[field.name]}
              onChange={(event) => onChange({ [field.name]: event.target.value })}
            />
          )}
        </FormField>
      ))}
      <VersionField
        versions={versions}
        value={values.patternVersionId}
        onChange={(id) => onChange({ patternVersionId: id })}
        dir={dir}
      />
      <FormField
        label={t("reason")}
        hint={t("reasonHint", { max: MAX_CHANGE_REASON })}
        error={showError && error === "reason" ? t("reasonRequired") : undefined}
      >
        {(control) => (
          <Textarea
            {...control}
            maxLength={MAX_CHANGE_REASON}
            value={values.reason}
            onChange={(event) => onChange({ reason: event.target.value })}
          />
        )}
      </FormField>
    </div>
  );
}
