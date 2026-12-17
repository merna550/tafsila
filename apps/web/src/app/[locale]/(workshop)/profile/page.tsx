/** The workshop profile route: reads the public-links flag on the server and renders the profile screen. */
import { isRequestLinkPublic } from "@tafsila/config";
import type { ReactElement } from "react";
import { ProfileScreen } from "@/features/workshop-profile";

/**
 * Renders the profile; the request link switch shows only when public links are on (REQUEST_LINK_PUBLIC_ENABLED).
 *
 * @returns The page.
 */
export default function ProfilePage(): ReactElement {
  return <ProfileScreen requestLinkAvailable={isRequestLinkPublic()} />;
}
