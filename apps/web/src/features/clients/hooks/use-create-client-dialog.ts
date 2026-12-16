"use client";
/** Hook behind the "new client" dialog of the list: its open state, the form, and opening with empty fields; a save opens her profile. */
import { useState } from "react";
import { useRouter } from "@/shared/i18n";
import { useClientForm, type ClientForm } from "./use-client-form";

/** What the list screen needs to run the dialog. */
export interface CreateClientDialog extends ClientForm {
  /** Whether the dialog is open. */
  readonly creating: boolean;
  /** Called when the dialog asks to open or close. */
  readonly setCreating: (open: boolean) => void;
  /** Opens the dialog with empty fields. */
  readonly openCreate: () => void;
}

/**
 * Wires the create dialog.
 *
 * @returns The form, the open state and the opener.
 */
export function useCreateClientDialog(): CreateClientDialog {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const client = useClientForm({ onSaved: (saved) => router.push(`/clients/${saved.id}`) });
  return {
    ...client,
    creating,
    setCreating,
    openCreate: () => {
      client.reset();
      setCreating(true);
    },
  };
}
