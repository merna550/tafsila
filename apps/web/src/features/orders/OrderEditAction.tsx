"use client";
/** A button that opens the ordinary order edit dialog; other screens (the approval screen) hand it in so they need not rebuild the form. */
import type { Order } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useLocale } from "next-intl";
import { useState, type ReactElement, type ReactNode } from "react";
import { useClients } from "@/features/clients";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { OrderFormDialog } from "./components/OrderFormDialog";
import { useOrderForm } from "./hooks/use-order-form";

/** Props for {@link OrderEditAction}. */
export interface OrderEditActionProps {
  /** The order to edit. */
  readonly order: Order;
  /** The button's text. */
  readonly children: ReactNode;
}

/**
 * The button and its dialog.
 *
 * @param props - The order and the label.
 * @returns The button with its dialog.
 */
export function OrderEditAction({ order, children }: Readonly<OrderEditActionProps>): ReactElement {
  const dir = DIRECTION[useLocale() as AppLocale];
  const clients = useClients("", 100);
  const [open, setOpen] = useState(false);
  const { form, onSubmit, pending, reset } = useOrderForm({ order, onSaved: () => setOpen(false) });
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        {children}
      </Button>
      <OrderFormDialog
        open={open}
        onOpenChange={setOpen}
        editing
        form={form}
        onSubmit={onSubmit}
        pending={pending}
        dir={dir}
        clients={clients.clients}
      />
    </>
  );
}
