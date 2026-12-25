/** Layout of the auth screens: the workshop-look shell around a centred card. */
import type { ReactElement, ReactNode } from "react";
import { AuthShell } from "@/features/auth";

/**
 * Puts the page's heading and card inside the shared auth frame.
 *
 * @param props - The page.
 * @param props.children - The open screen.
 * @returns The layout.
 */
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>): ReactElement {
  return <AuthShell>{children}</AuthShell>;
}
