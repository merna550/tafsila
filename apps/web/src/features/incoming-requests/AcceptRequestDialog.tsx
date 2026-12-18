/** The accept dialog: price, deposit and due date for a request; "accept" creates the client and the order in one step. */
import type { IncomingRequest } from "@tafsila/schemas";
import { Button, Dialog, FormField, Input } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useAcceptForm, type AcceptForm } from "./hooks/use-accept-form";

/** Props for {@link AcceptRequestDialog}. */
export interface AcceptRequestDialogProps {
  /** The request being accepted. */
  readonly request: IncomingRequest;
  /** Called when the dialog asks to close. */
  readonly onClose: () => void;
}

/**
 * The three fields: price, deposit and due date.
 *
 * @param props - The form and the request.
 * @returns The fields.
 */
function AcceptFields({
  form,
  request,
}: Readonly<{ form: AcceptForm; request: IncomingRequest }>): ReactElement {
  const t = useTranslations("requests.accept");
  /**
   * The translated problem of a field.
   *
   * @param field - Field name.
   * @returns The text, or undefined when the field is fine.
   */
  const problem = (field: "price" | "deposit"): string | undefined => {
    const found = form.problems[field];
    return found ? t(`problems.${found}`) : undefined;
  };
  return (
    <>
      <FormField label={t("price")} error={problem("price")}>
        {(control) => (
          <Input
            inputMode="decimal"
            autoComplete="off"
            {...control}
            value={form.values.price}
            onChange={(event) => form.edit({ price: event.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("deposit")} hint={t("depositHint")} error={problem("deposit")}>
        {(control) => (
          <Input
            inputMode="decimal"
            autoComplete="off"
            {...control}
            value={form.values.deposit}
            onChange={(event) => form.edit({ deposit: event.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("dueDate")} hint={request.neededBy ? t("dueDateHint") : undefined}>
        {(control) => (
          <Input
            type="date"
            {...control}
            value={form.values.dueDate}
            onChange={(event) => form.edit({ dueDate: event.target.value })}
          />
        )}
      </FormField>
    </>
  );
}

/**
 * The dialog; it exists only while open, so each opening starts from an empty form.
 *
 * @param props - The request and the close handler.
 * @returns The dialog.
 */
export function AcceptRequestDialog({ request, onClose }: Readonly<AcceptRequestDialogProps>): ReactElement {
  const t = useTranslations("requests.accept");
  const dir = DIRECTION[useLocale() as AppLocale];
  const form = useAcceptForm(request, onClose);
  return (
    <Dialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      dir={dir}
      title={t("title")}
      description={t("description", { name: request.name, piece: request.piece })}
      closeLabel={t("close")}
      footer={
        <>
          <Button type="submit" form="accept-request-form" disabled={form.pending}>
            {t("submit")}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
        </>
      }
    >
      <form
        id="accept-request-form"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit();
        }}
      >
        <AcceptFields form={form} request={request} />
      </form>
    </Dialog>
  );
}
