/** The fields of the record-payment dialog: order picker, amount with quick choices, method, date, receiver, receipt choice and the "paid in full" hint. */
import { ORDER_PAYMENT_METHODS, type OrderPaymentMethod } from "@tafsila/schemas";
import { Checkbox, FormField, Input, Select, SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import { useMoney } from "@/entities/order";

import { balanceOf } from "./model/order-view";
import { QUICK_AMOUNTS, type PayableOrder, type PaymentForm } from "./model/payment-form";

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
 * The amount: a centred card with a big number, and the "full remaining / half / other" choices under it.
 *
 * @param props - The form.
 * @returns The field.
 */
export function AmountField({ form }: Readonly<Pick<FieldsProps, "form">>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  const money = useMoney();
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg bg-background px-4 py-4 text-center">
        <label htmlFor={id} className="block text-sm text-muted">
          {t("amount")}
        </label>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          dir="ltr"
          aria-invalid={form.amount.invalid}
          aria-describedby={form.amount.invalid ? errorId : undefined}
          className="w-full min-w-0 bg-transparent text-center text-2xl font-bold text-text outline-none focus-visible:outline-2 focus-visible:outline-focus"
          value={form.amount.text}
          onChange={(event) => form.typeAmount(event.target.value)}
        />
      </div>
      {form.amount.invalid ? (
        <p id={errorId} role="alert" className="m-0 text-sm text-danger">
          {t("invalid", { balance: money(balanceOf(form.order)) })}
        </p>
      ) : null}
      <SegmentedControl
        fill
        label={t("quickLabel")}
        value={form.quick}
        onChange={form.setQuick}
        options={QUICK_AMOUNTS.map((value) => ({ value, label: t(`quick.${value}`) }))}
      />
    </div>
  );
}

/**
 * The method and the day received side by side, then who received it.
 *
 * @param props - The form and the direction.
 * @returns The three fields.
 */
export function MethodDateReceiver({ form, dir }: Readonly<FieldsProps>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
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
        <FormField label={t("paidOn")}>
          {(control) => (
            <span className="relative block">
              <Input
                type="date"
                {...control}
                className={form.paidOn === "" ? "text-transparent" : undefined}
                value={form.paidOn}
                onChange={(event) => form.setPaidOn(event.target.value)}
              />
              {form.paidOn === "" ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 start-10 flex items-center text-muted"
                >
                  {t("today")}
                </span>
              ) : null}
            </span>
          )}
        </FormField>
      </div>
      <FormField label={t("receivedBy")}>
        {(control) => (
          <Input
            autoComplete="off"
            maxLength={120}
            placeholder={t("receivedByPlaceholder")}
            {...control}
            value={form.receivedBy}
            onChange={(event) => form.setReceivedBy(event.target.value)}
          />
        )}
      </FormField>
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
