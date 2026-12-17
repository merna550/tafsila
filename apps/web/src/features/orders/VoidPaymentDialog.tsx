/** Dialog that voids a payment: the reason is required and stays on the ledger row. */
import { voidOrderPaymentInputSchema, type OrderPayment } from "@tafsila/schemas";
import { Button, Dialog, FormField, Textarea } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useMoney } from "@/entities/order";

/** Props for {@link VoidPaymentDialog}. */
interface VoidPaymentDialogProps {
  /** The payment to void, or null while the dialog is closed. */
  readonly payment: OrderPayment | null;
  /** Called when it asks to close. */
  readonly onClose: () => void;
  /** Called with the reason when the user confirms. */
  readonly onConfirm: (reason: string) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The form of the open dialog; it exists only while open, so the reason starts empty each time.
 *
 * @param props - The payment and handlers.
 * @returns The form.
 */
function VoidForm({
  payment,
  onClose,
  onConfirm,
  pending,
}: Readonly<Omit<VoidPaymentDialogProps, "dir" | "payment"> & { payment: OrderPayment }>): ReactElement {
  const t = useTranslations("orders.voidDialog");
  const money = useMoney();
  const [reason, setReason] = useState("");
  const parsed = voidOrderPaymentInputSchema.safeParse({ reason });
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed.success) onConfirm(parsed.data.reason);
      }}
    >
      <p className="text-sm text-muted">{t("description", { amount: money(payment.amountPiastres) })}</p>
      <FormField label={t("reason")}>
        {(control) => (
          <Textarea
            {...control}
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </FormField>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="danger" disabled={pending || !parsed.success}>
          {t("confirm")}
        </Button>
      </div>
    </form>
  );
}

/**
 * Renders the void dialog.
 *
 * @param props - The payment (null closes it) and handlers.
 * @returns The dialog.
 */
export function VoidPaymentDialog({ payment, dir, ...rest }: Readonly<VoidPaymentDialogProps>): ReactElement {
  const t = useTranslations("orders.voidDialog");
  return (
    <Dialog
      open={payment !== null}
      onOpenChange={(next) => (next ? undefined : rest.onClose())}
      dir={dir}
      title={t("title")}
      closeLabel={t("close")}
    >
      {payment ? <VoidForm payment={payment} {...rest} /> : null}
    </Dialog>
  );
}
