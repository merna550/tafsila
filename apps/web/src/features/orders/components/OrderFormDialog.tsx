/** Drawer to create or edit an order: client, garment, pattern link, measurements, money, dates, fabric and notes. */
import { Button, FormField, Input, Select, Sheet, Textarea } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { isOrderFormErrorKey, type OrderFormValues } from "../model/order-form.schema";
import { formatPounds } from "@/entities/order";
import { remainingAfterDeposit } from "../model/order-view";
import { OrderMeasurementsField } from "./OrderMeasurementsField";
import { OrderPatternField } from "./OrderPatternField";

/** Garment types offered as suggestions (the field accepts any text). */
const GARMENT_SUGGESTIONS = ["dress", "abaya", "blouse", "skirt", "trousers", "jacket", "kaftan"] as const;

/** Props for {@link OrderFormDialog}. */
interface OrderFormDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** True when editing an existing order (the client cannot change). */
  readonly editing: boolean;
  /** The form from `useOrderForm`. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Submit handler. */
  readonly onSubmit: (event?: React.BaseSyntheticEvent) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** Clients to choose from. */
  readonly clients: readonly { readonly id: string; readonly name: string }[];
  /** A "price it from cost" link shown under the price field when editing (an element from the page: this feature must not import pricing). */
  readonly priceLink?: ReactNode;
}

/** Props for {@link ClientField}. */
interface ClientFieldProps {
  /** The form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** True when editing (the client is fixed). */
  readonly editing: boolean;
  /** Clients to choose from. */
  readonly clients: readonly { readonly id: string; readonly name: string }[];
  /** Translated error text, if any. */
  readonly error: string | undefined;
}

/**
 * The client picker field.
 *
 * @param props - Form, direction, clients and error.
 * @returns The field.
 */
function ClientField({ form, dir, editing, clients, error }: Readonly<ClientFieldProps>): ReactElement {
  const t = useTranslations("orders.form");
  return (
    <FormField label={t("client")} error={error}>
      {(control) => (
        <Controller
          control={form.control}
          name="clientId"
          render={({ field }) => (
            <Select
              {...control}
              dir={dir}
              disabled={editing}
              placeholder={t("clientPlaceholder")}
              options={clients.map((c) => ({ value: c.id, label: c.name }))}
              value={field.value === "" ? undefined : field.value}
              onValueChange={field.onChange}
            />
          )}
        />
      )}
    </FormField>
  );
}

/** Props shared by the field groups: the form and the error translator. */
interface GroupProps {
  /** The order form. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Translates a schema message key. */
  readonly text: (message: string | undefined) => string | undefined;
}

/**
 * The garment type (with suggestions) and the short name.
 *
 * @param props - The form and the error translator.
 * @returns The two fields side by side.
 */
function GarmentFields({ form, text }: Readonly<GroupProps>): ReactElement {
  const t = useTranslations("orders.form");
  const tTypes = useTranslations("orders.garments");
  const { errors } = form.formState;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={t("garmentType")} error={text(errors.garmentType?.message)}>
        {(control) => (
          <>
            <Input
              autoComplete="off"
              list="order-garment-types"
              placeholder={t("garmentPlaceholder")}
              {...control}
              {...form.register("garmentType")}
            />
            <datalist id="order-garment-types">
              {GARMENT_SUGGESTIONS.map((key) => (
                <option key={key} value={tTypes(key)} />
              ))}
            </datalist>
          </>
        )}
      </FormField>
      <FormField label={t("title")} error={text(errors.title?.message)}>
        {(control) => <Input autoComplete="off" {...control} {...form.register("title")} />}
      </FormField>
    </div>
  );
}

/** Props for {@link MoneyDateFields}. */
interface MoneyDateFieldsProps extends GroupProps {
  /** The link under the price field. */
  readonly priceLink?: ReactNode;
  /** True when editing: the deposit is not asked again. */
  readonly editing: boolean;
}

/**
 * Price, deposit, the two dates and the fabric and lining notes.
 *
 * @param props - The form, the error translator and whether it is an edit.
 * @returns The grid of fields.
 */
function MoneyDateFields({ form, text, editing, priceLink }: Readonly<MoneyDateFieldsProps>): ReactElement {
  const t = useTranslations("orders.form");
  const { errors } = form.formState;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField
        label={t("price")}
        error={text(errors.price?.message)}
        hint={editing ? priceLink : undefined}
      >
        {(control) => <Input inputMode="decimal" {...control} {...form.register("price")} />}
      </FormField>
      {editing ? null : (
        <FormField label={t("paid")} error={text(errors.paid?.message)}>
          {(control) => <Input inputMode="decimal" {...control} {...form.register("paid")} />}
        </FormField>
      )}
      <FormField label={t("fittingDate")} error={text(errors.fittingDate?.message)}>
        {(control) => <Input type="date" {...control} {...form.register("fittingDate")} />}
      </FormField>
      <FormField label={t("dueDate")} error={text(errors.dueDate?.message)}>
        {(control) => <Input type="date" {...control} {...form.register("dueDate")} />}
      </FormField>
      <FormField label={t("fabricNote")} error={text(errors.fabricNote?.message)}>
        {(control) => <Input autoComplete="off" {...control} {...form.register("fabricNote")} />}
      </FormField>
      <FormField label={t("liningNote")} error={text(errors.liningNote?.message)}>
        {(control) => <Input autoComplete="off" {...control} {...form.register("liningNote")} />}
      </FormField>
    </div>
  );
}

/** Props for {@link OrderFormFields}. */
interface OrderFormFieldsProps
  extends Pick<OrderFormDialogProps, "dir" | "editing" | "clients" | "onSubmit" | "priceLink">, GroupProps {}

/**
 * The form's fields in their order: client, garment, pattern, measurements, money and dates, notes.
 *
 * @param props - The form, direction, mode, clients, submit handler and the error translator.
 * @returns The form element.
 */
function OrderFormFields(props: Readonly<OrderFormFieldsProps>): ReactElement {
  const { form, dir, editing, clients, text, onSubmit, priceLink } = props;
  const t = useTranslations("orders.form");
  const { errors } = form.formState;
  return (
    <form id="order-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <ClientField
        form={form}
        dir={dir}
        editing={editing}
        clients={clients}
        error={text(errors.clientId?.message)}
      />
      <GarmentFields form={form} text={text} />
      <OrderPatternField form={form} dir={dir} error={text(errors.patternVersionId?.message)} />
      <OrderMeasurementsField form={form} dir={dir} editing={editing} text={text} />
      <MoneyDateFields form={form} text={text} editing={editing} priceLink={priceLink} />
      <FormField label={t("notes")} error={text(errors.notes?.message)}>
        {(control) => <Textarea {...control} {...form.register("notes")} />}
      </FormField>
    </form>
  );
}

/**
 * Renders the "remaining after deposit" line of the drawer's footer.
 *
 * @param props - The form.
 * @param props.form - The order form.
 * @returns The line, or nothing until a price is typed.
 */
function RemainingLine({ form }: Readonly<{ form: UseFormReturn<OrderFormValues> }>): ReactElement | null {
  const t = useTranslations("orders");
  const locale = useLocale();
  const [price, paid] = form.watch(["price", "paid"]);
  const remaining = remainingAfterDeposit(price, paid);
  if (remaining === null) return null;
  return (
    <p className="me-auto text-sm font-semibold text-text">
      {t("form.remaining", { amount: t("money", { amount: formatPounds(remaining, locale) }) })}
    </p>
  );
}

/**
 * Renders the form inside a side drawer.
 *
 * @param props - Open state, form, clients and handlers.
 * @returns The drawer.
 */
export function OrderFormDialog(props: Readonly<OrderFormDialogProps>): ReactElement {
  const { open, onOpenChange, editing, form, onSubmit, pending, dir, clients, priceLink } = props;
  const t = useTranslations("orders.form");
  /**
   * Translates a schema message key, or passes an API message through.
   *
   * @param message - Key or text.
   * @returns Text for the field.
   */
  const text = (message: string | undefined): string | undefined => {
    if (message === undefined) return undefined;
    return isOrderFormErrorKey(message) ? t(`errors.${message}`) : message;
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      dir={dir}
      width="wide"
      title={editing ? t("editTitle") : t("createTitle")}
      description={editing ? undefined : t("createDescription")}
      closeLabel={t("close")}
      footer={
        <>
          {editing ? null : <RemainingLine form={form} />}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="order-form" disabled={pending}>
            {editing ? t("saveEdit") : t("save")}
          </Button>
        </>
      }
    >
      <OrderFormFields
        form={form}
        dir={dir}
        editing={editing}
        clients={clients}
        text={text}
        onSubmit={onSubmit}
        priceLink={priceLink}
      />
    </Sheet>
  );
}
