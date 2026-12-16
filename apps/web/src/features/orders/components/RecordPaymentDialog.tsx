/** Dialog to record a payment (amount, method, date): it becomes one row of the order's ledger, never above the price. */
import {
  ORDER_PAYMENT_METHODS,
  type CreateOrderPaymentInput,
  type OrderPaymentMethod,
} from "@tafsila/schemas";
import { Button, Dialog, FormField, Input, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useMoney } from "../model/use-money";
import { parsePiastres } from "../model/order-view";

/** Props for {@link RecordPaymentDialog}. */
interface RecordPaymentDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** What is still owed, in piastres. */
  readonly balance: number;
  /** Called with the payment to record. */
  readonly onConfirm: (payment: CreateOrderPaymentInput) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** Props for {@link MethodAndDate}. */
interface MethodAndDateProps {
  readonly dir: "rtl" | "ltr";
  readonly method: OrderPaymentMethod;
  readonly onMethod: (method: OrderPaymentMethod) => void;
  readonly paidOn: string;
  readonly onPaidOn: (day: string) => void;
}

/**
 * The method and date fields of the payment dialog.
 *
 * @param props - Direction, values and setters.
 * @returns The two fields.
 */
function MethodAndDate({
  dir,
  method,
  onMethod,
  paidOn,
  onPaidOn,
}: Readonly<MethodAndDateProps>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  return (
    <>
      <FormField label={t("method")}>
        {(control) => (
          <Select
            {...control}
            dir={dir}
            value={method}
            onValueChange={(value) => onMethod(value as OrderPaymentMethod)}
            options={ORDER_PAYMENT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))}
          />
        )}
      </FormField>
      <FormField label={t("paidOn")} hint={t("paidOnHint")}>
        {(control) => (
          <Input type="date" {...control} value={paidOn} onChange={(e) => onPaidOn(e.target.value)} />
        )}
      </FormField>
    </>
  );
}

/**
 * Renders the payment dialog.
 *
 * @param props - Open state, balance and handlers.
 * @returns The dialog.
 */
export function RecordPaymentDialog(props: Readonly<RecordPaymentDialogProps>): ReactElement {
  const { open, onOpenChange, balance, onConfirm, pending, dir } = props;
  const t = useTranslations("orders.paymentDialog");
  const money = useMoney();
  const [text, setText] = useState("");
  const [method, setMethod] = useState<OrderPaymentMethod>("cash");
  const [paidOn, setPaidOn] = useState("");
  const amount = parsePiastres(text);
  const invalid = text.trim() !== "" && (amount === null || amount === 0 || amount > balance);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dir={dir} title={t("title")} closeLabel={t("close")}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (amount !== null && amount > 0 && amount <= balance) {
            onConfirm({ amountPiastres: amount, method, ...(paidOn === "" ? {} : { paidOn }) });
          }
        }}
      >
        <FormField
          label={t("amount")}
          hint={t("hint", { balance: money(balance) })}
          error={invalid ? t("invalid", { balance: money(balance) }) : undefined}
        >
          {(control) => (
            <Input
              inputMode="decimal"
              autoComplete="off"
              {...control}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </FormField>
        <MethodAndDate dir={dir} method={method} onMethod={setMethod} paidOn={paidOn} onPaidOn={setPaidOn} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={pending || amount === null || amount === 0 || invalid}>
            {t("confirm")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
