/** The client profile route: composes the clients feature with the id from the URL. */
import type { ReactElement } from "react";
import { ClientProfileScreen } from "@/features/clients";
import { GeneratePatternAction } from "@/features/generate-pattern";
import { clientOrderSlots } from "@/features/orders";
import { ClientReportLink } from "@/features/reports";

/**
 * Renders one client's profile, with the "period report" button next to the order actions and "pattern with these measurements" on each set.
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
        setAction: <GeneratePatternAction clientId={id} />,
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
