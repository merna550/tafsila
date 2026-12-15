/** The actions of the clients heading: import, and "new client" once she has clients. */
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { NewClientButton } from "./NewClientButton";

/** Props for {@link ClientsActions}. */
interface ClientsActionsProps {
  /** Whether to show "new client" (hidden on the first-visit empty state, which has its own). */
  readonly showNew: boolean;
  /** The import button with its dialog. */
  readonly importButton: ReactNode;
  /** Opens the create dialog. */
  readonly onNew: () => void;
}

/**
 * Renders the buttons.
 *
 * @param props - Visibility of "new" and its handler.
 * @returns The buttons.
 */
export function ClientsActions({
  showNew,
  onNew,
  importButton,
}: Readonly<ClientsActionsProps>): ReactElement {
  const t = useTranslations("clients");
  return (
    <div className="flex flex-wrap gap-2">
      {importButton}
      {showNew ? <NewClientButton label={t("new")} onClick={onNew} /> : null}
    </div>
  );
}
