/** Dialog to create or edit an order: client, title, price, deposit, due date and notes. */
import { Button, Dialog, FormField, Input, Select, Textarea } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { isOrderFormErrorKey, type OrderFormValues } from "../model/order-form.schema";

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

/**
 * Renders the form inside a dialog.
 *
 * @param props - Open state, form, clients and handlers.
 * @returns The dialog.
 */
export function OrderFormDialog(props: Readonly<OrderFormDialogProps>): ReactElement {
  const { open, onOpenChange, editing, form, onSubmit, pending, dir, clients } = props;
  const t = useTranslations("orders.form");
  const { errors } = form.formState;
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
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      dir={dir}
      title={editing ? t("editTitle") : t("createTitle")}
      closeLabel={t("close")}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <ClientField
          form={form}
          dir={dir}
          editing={editing}
          clients={clients}
          error={text(errors.clientId?.message)}
        />
        <FormField label={t("title")} error={text(errors.title?.message)}>
          {(control) => <Input autoComplete="off" {...control} {...form.register("title")} />}
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t("price")} error={text(errors.price?.message)}>
            {(control) => <Input inputMode="decimal" {...control} {...form.register("price")} />}
          </FormField>
          {editing ? null : (
            <FormField label={t("paid")} error={text(errors.paid?.message)}>
              {(control) => <Input inputMode="decimal" {...control} {...form.register("paid")} />}
            </FormField>
          )}
        </div>
        <FormField label={t("dueDate")} error={text(errors.dueDate?.message)}>
          {(control) => <Input type="date" {...control} {...form.register("dueDate")} />}
        </FormField>
        <FormField label={t("notes")} error={text(errors.notes?.message)}>
          {(control) => <Textarea {...control} {...form.register("notes")} />}
        </FormField>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {t("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
