/** The client profile route: composes the clients feature with the id from the URL. */
import type { ReactElement } from "react";
import { ClientProfileScreen } from "@/features/clients";
import { clientOrderSlots } from "@/features/orders";
import { ClientReportLink } from "@/features/reports";

/**
 * Renders one client's profile, with the "period report" button next to the order actions.
 *
 * @param props - Route params.
 * @param props.params - Holds the client id.
 * @returns The page.
 */
export default async function ClientProfilePage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  const slots = clientOrderSlots(id);
  return (
    <ClientProfileScreen
      id={id}
      slots={{
        ...slots,
        actions: (
          <>
            {slots.actions}
            <ClientReportLink clientId={id} />
          </>
        ),
      }}
    />
  );
}
