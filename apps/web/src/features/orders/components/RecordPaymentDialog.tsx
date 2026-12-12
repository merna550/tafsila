/** Dialog to record a payment: the amount received now is added to what was paid, never above the price. */
import { Button, Dialog, FormField, Input } from "@tafsila/ui";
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
  /** Called with the amount received, in piastres. */
  readonly onConfirm: (piastres: number) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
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
  const amount = parsePiastres(text);
  const invalid = text.trim() !== "" && (amount === null || amount === 0 || amount > balance);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dir={dir} title={t("title")} closeLabel={t("close")}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (amount !== null && amount > 0 && amount <= balance) onConfirm(amount);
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
