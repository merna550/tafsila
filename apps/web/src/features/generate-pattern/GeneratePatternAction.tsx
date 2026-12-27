"use client";
/** The "pattern with these measurements" button of a measurement set card; the dialog loads on the first open only (issue #506). */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState, type ReactElement } from "react";
import { useCardMeasurementSet } from "@/features/clients";

/** The dialog, as its own chunk so the client page does not carry the pattern page code. */
const GeneratePatternDialog = dynamic(
  () => import("./GeneratePatternDialog").then((m) => m.GeneratePatternDialog),
  { ssr: false },
);

/**
 * Renders the button and, while it is open, the dialog for the set the card shows.
 *
 * @param props - Component props.
 * @param props.clientId - The client of the profile.
 * @returns The button and the dialog.
 */
export function GeneratePatternAction({ clientId }: Readonly<{ clientId: string }>): ReactElement {
  const t = useTranslations("generatePattern");
  const set = useCardMeasurementSet();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {t("action")}
        <span className="sr-only"> {set.label}</span>
      </Button>
      {open ? (
        <GeneratePatternDialog
          clientId={clientId}
          setId={set.id}
          setLabel={set.label}
          setWhen={set.when}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
