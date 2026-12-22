"use client";
/** The "new order" button with its dialog; a saved order opens its page. Shared by the orders screen and the workshop home. */
import { Button, PlusIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useClients } from "@/features/clients";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { useOrderForm } from "./hooks/use-order-form";

/** Most clients offered in the dialog's picker (the API maximum page). */
const CLIENT_CHOICES = 100;

/**
 * Renders the button; pressing it opens the create-order dialog.
 *
 * @returns The button and its dialog.
 */
export function NewOrderAction(): ReactElement {
  const t = useTranslations("orders");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const clients = useClients("", CLIENT_CHOICES);
  const [creating, setCreating] = useState(false);
  const { form, onSubmit, pending, reset } = useOrderForm({
    onSaved: (order) => router.push(`/orders/${order.id}`),
  });
  return (
    <>
      <Button
        onClick={() => {
          reset();
          setCreating(true);
        }}
      >
        <PlusIcon className="size-5" />
        {t("new")}
      </Button>
      <OrderFormDialog
        open={creating}
        onOpenChange={setCreating}
        editing={false}
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={DIRECTION[locale]}
        clients={clients.clients}
      />
    </>
  );
}
