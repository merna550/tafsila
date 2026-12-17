/** The fields of the record-payment dialog: order picker, amount with quick choices, method, date, receiver, receipt choice and the "paid in full" hint. */
import { ORDER_PAYMENT_METHODS, type OrderPaymentMethod } from "@tafsila/schemas";
import { Checkbox, FormField, Input, Select, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import type { PaymentForm } from "../hooks/use-payment-form";
import { balanceOf } from "../model/order-view";
import { QUICK_AMOUNTS, type PayableOrder } from "../model/payment-form";

/** Props shared by the field groups. */
interface FieldsProps {
  /** The form state. */
  readonly form: PaymentForm;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The order to pay: a select of orders with what each still owes.
 *
 * @param props - The form, the choices and the direction.
 * @returns The field.
 */
export function OrderPicker({
  form,
  orders,
  dir,
}: Readonly<FieldsProps & { orders: readonly PayableOrder[] }>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  const money = useMoney();
  return (
    <FormField label={t("order")}>
      {(control) => (
        <Select
          {...control}
          dir={dir}
          value={form.order.id}
          onValueChange={form.setOrderId}
          options={orders.map((order) => ({
            value: order.id,
            label: t("orderOption", {
              client: order.clientName,
              title: order.title,
              remaining: money(balanceOf(order)),
            }),
          }))}
        />
      )}
    </FormField>
  );
}

/**
 * The amount field with the "full remaining / half / other" choices under it.
 *
 * @param props - The form.
 * @returns The field.
 */
export function AmountField({ form }: Readonly<Pick<FieldsProps, "form">>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  const money = useMoney();
  const balance = balanceOf(form.order);
  return (
    <div className="flex flex-col gap-2">
      <FormField
        label={t("amount")}
        hint={t("hint", { balance: money(balance) })}
        error={form.amount.invalid ? t("invalid", { balance: money(balance) }) : undefined}
      >
        {(control) => (
          <Input
            inputMode="decimal"
            autoComplete="off"
            {...control}
            value={form.amount.text}
            onChange={(event) => form.typeAmount(event.target.value)}
          />
        )}
      </FormField>
      <SegmentedControl
        label={t("quickLabel")}
        className="self-start"
        value={form.quick}
        onChange={form.setQuick}
        options={QUICK_AMOUNTS.map((value) => ({ value, label: t(`quick.${value}`) }))}
      />
    </div>
  );
}

/**
 * The method, the day received and who received it.
 *
 * @param props - The form and the direction.
 * @returns The three fields.
 */
export function MethodDateReceiver({ form, dir }: Readonly<FieldsProps>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  return (
    <>
      <FormField label={t("method")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={form.method}
            onValueChange={(value) => form.setMethod(value as OrderPaymentMethod)}
            options={ORDER_PAYMENT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("paidOn")} hint={t("paidOnHint")}>
          {(control) => (
            <Input
              type="date"
              {...control}
              value={form.paidOn}
              onChange={(event) => form.setPaidOn(event.target.value)}
            />
          )}
        </FormField>
        <FormField label={t("receivedBy")} hint={t("receivedByHint")}>
          {(control) => (
            <Input
              autoComplete="off"
              maxLength={120}
              {...control}
              value={form.receivedBy}
              onChange={(event) => form.setReceivedBy(event.target.value)}
            />
          )}
        </FormField>
      </div>
    </>
  );
}

/**
 * The receipt checkbox and, when the amount settles the order, the green "paid in full" note.
 *
 * @param props - The form.
 * @returns The two lines.
 */
export function ReceiptAndHint({ form }: Readonly<Pick<FieldsProps, "form">>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  return (
    <>
      <label className="flex min-h-11 items-center gap-3 text-sm text-text">
        <Checkbox checked={form.receipt} onCheckedChange={(next) => form.setReceipt(next === true)} />
        {t("receipt")}
      </label>
      {form.amount.paidInFull ? (
        <p
          role="status"
          className="flex justify-between gap-2 rounded-md bg-order-delivered-soft px-3 py-2 text-sm font-semibold text-order-delivered-ink"
        >
          <span>{t("afterSaving")}</span>
          <span>{t("paidInFull")}</span>
        </p>
      ) : null}
    </>
  );
}
