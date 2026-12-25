"use client";
/** Hook that sets the workshop theme on <body> while a themed frame is mounted. */
import { useEffect } from "react";

/**
 * Sets the workshop theme scope on <body> while the caller is mounted: dialogs, drawers and menus render in a portal under <body>, outside the frame, and would otherwise be teal.
 */
export function useBrandOnBody(): void {
  useEffect(() => {
    document.body.dataset.brand = "workshop";
    return () => {
      delete document.body.dataset.brand;
    };
  }, []);
}
