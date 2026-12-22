/** Dev-only: the admin users tab inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { AdminTabsView } from "@/features/admin-shell";
import { AdminUsersScreen } from "@/features/admin-users";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the admin heading, tabs and users screen in the shell.
 *
 * @returns The page.
 */
export default function AdminLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <div className="flex flex-col gap-5">
        <AdminTabsView pathname="/admin/users" />
        <AdminUsersScreen />
      </div>
    </WorkshopShell>
  );
}
