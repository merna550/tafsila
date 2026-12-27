/** Dialog to add a stock item: kind, name, colour, unit, width, cost, place and the level that counts as low. */
import { STOCK_KINDS, STOCK_UNITS } from "@tafsila/schemas";
import { Button, Dialog, FormField, Input, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ItemForm } from "../model/form-state";
import type { ItemField, ItemValues } from "../model/stock-forms";

/** Props for {@link AddItemDialogView}. */
export interface AddItemDialogViewProps {
  /** Called when it asks to close. */
  readonly onClose: () => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** The dialog's state, from `useItemForm`. */
  readonly form: ItemForm;
}

/** The text fields of the dialog, in order. */
const TEXT_FIELDS = ["name", "colour", "width", "cost", "location", "lowAt"] as const;

/** Fields typed as numbers, so phones show the number pad. */
const NUMERIC: readonly string[] = ["width", "cost", "lowAt"];

/**
 * The kind and unit pickers.
 *
 * @param props - Direction and the form.
 * @returns The two selects.
 */
function KindAndUnit({ dir, form }: Readonly<{ dir: "rtl" | "ltr"; form: ItemForm }>): ReactElement {
  const t = useTranslations("stock.add");
  return (
    <>
      <FormField label={t("kind")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={form.values.kind}
            onValueChange={(kind) => form.edit({ kind: kind as ItemValues["kind"] })}
            options={STOCK_KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
          />
        )}
      </FormField>
      <FormField label={t("unit")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={form.values.unit}
            onValueChange={(unit) => form.edit({ unit: unit as ItemValues["unit"] })}
            options={STOCK_UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
          />
        )}
      </FormField>
    </>
  );
}

/**
 * The six text fields; cost and the low level have a hint that follows the unit.
 *
 * @param props - The form.
 * @returns The fields.
 */
function TextFields({ form }: Readonly<{ form: ItemForm }>): ReactElement {
  const t = useTranslations("stock.add");
  const tErrors = useTranslations("stock.errors");
  return (
    <>
      {TEXT_FIELDS.map((field) => {
        const problem = form.errors[field as ItemField];
        const hinted = field === "cost" || field === "lowAt";
        return (
          <FormField
            key={field}
            label={t(`fields.${field}`)}
            hint={hinted ? t(`hints.${field}.${form.values.unit}`) : undefined}
            error={problem ? tErrors(problem) : undefined}
          >
            {(control) => (
              <Input
                autoComplete="off"
                inputMode={NUMERIC.includes(field) ? "decimal" : undefined}
                {...control}
                value={form.values[field]}
                onChange={(event) => form.edit({ [field]: event.target.value })}
              />
            )}
          </FormField>
        );
      })}
    </>
  );
}

/**
 * Renders the dialog.
 *
 * @param props - Close handler, direction and the form state.
 * @returns The dialog.
 */
export function AddItemDialogView({ onClose, dir, form }: Readonly<AddItemDialogViewProps>): ReactElement {
  const t = useTranslations("stock.add");
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      dir={dir}
      width="wide"
      title={t("title")}
      closeLabel={t("close")}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          // The dialog can sit inside another form (the order drawer): React bubbles submit through portals.
          event.stopPropagation();
          void form.save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <KindAndUnit dir={dir} form={form} />
          <TextFields form={form} />
        </div>
        {form.problem ? (
          <p role="alert" className="rounded-md bg-late-soft px-3 py-2 text-sm font-semibold text-late-ink">
            {form.problem}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={form.pending}>
            {t("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
