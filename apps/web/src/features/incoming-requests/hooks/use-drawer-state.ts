"use client";
/** State of the requests drawer: open from a click or from the address `?requests=1` (the sidebar entry), and closing drops the parameter from the address. */
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** The address parameter that opens the drawer. */
const PARAM = "requests";

/** Whether the drawer is open and how to change it. */
export interface DrawerState {
  /** True while the drawer is open. */
  readonly open: boolean;
  /** Opens or closes the drawer. */
  readonly setOpen: (open: boolean) => void;
}

/**
 * Keeps the drawer's open state in step with the address.
 *
 * @returns The state.
 */
export function useDrawerState(): DrawerState {
  const wanted = useSearchParams().get(PARAM) === "1";
  const [open, setOpenState] = useState(wanted);
  useEffect(() => {
    if (wanted) setOpenState(true);
  }, [wanted]);
  return {
    open,
    setOpen: (next) => {
      setOpenState(next);
      if (!next && wanted) {
        const url = new URL(window.location.href);
        url.searchParams.delete(PARAM);
        window.history.replaceState(null, "", url);
      }
    },
  };
}
