/** The client's approval page `/{locale}/a/{token}`: no sign-in; a wrong link, a malformed one and a switched-off server all show "link no longer valid" (the API answers 404 for each). */
import type { ReactElement } from "react";
import { ClientApprovalScreen } from "@/features/client-approval";

/**
 * Renders the page for one link.
 *
 * @param props - Route params.
 * @param props.params - Holds the token.
 * @returns The page.
 */
export default async function ClientApprovalPage({
  params,
}: Readonly<{ params: Promise<{ token: string }> }>): Promise<ReactElement> {
  const { token } = await params;
  return <ClientApprovalScreen token={token} />;
}
