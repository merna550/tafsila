/** Dev-only: the real client page with the WhatsApp action inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ClientProfileScreen } from "@/features/clients";
import { GeneratePatternAction } from "@/features/generate-pattern";
import { clientOrderSlots } from "@/features/orders";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows one client page in the shell.
 *
 * @param props - Route params.
 * @param props.params - Holds the client id.
 * @returns The page.
 */
export default async function ClientDevPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  if (loadPublicConfig().appEnv === "production") notFound();
  const { id } = await params;
  return (
    <WorkshopShell initial="M" isAdmin>
      <ClientProfileScreen
        id={id}
        slots={{ ...clientOrderSlots(id), setAction: <GeneratePatternAction clientId={id} /> }}
      />
    </WorkshopShell>
  );
}
