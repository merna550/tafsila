/** Dev-only: the real profile screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { isRequestLinkPublic, loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ProfileScreen } from "@/features/workshop-profile";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the profile screen in the shell.
 *
 * @returns The page.
 */
export default function ProfileLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <ProfileScreen requestLinkAvailable={isRequestLinkPublic()} />
    </WorkshopShell>
  );
}
