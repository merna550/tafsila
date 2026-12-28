/** The three entry cards of /designs/new as one radio group: from scratch (soon), from my designs, from a photo or file. */
import { Badge } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { StartMode } from "../model/start-mode";

/** The plan label shown on a card (a label only, nothing is checked). */
type PlanLabel = "free" | "pro" | "workshop";

/** The cards in screen order, with their plan label and whether they open today. */
const CARDS: readonly { readonly mode: StartMode; readonly plan: PlanLabel; readonly live: boolean }[] = [
  { mode: "scratch", plan: "workshop", live: false },
  { mode: "library", plan: "free", live: true },
  { mode: "file", plan: "free", live: true },
];

/** Props for {@link EntryCards}. */
interface EntryCardsProps {
  /** The open card, or null while it is not known yet. */
  readonly value: StartMode | null;
  /** Called with the card the user picks. */
  readonly onChange: (mode: StartMode) => void;
}

/**
 * Renders the entry cards; arrow keys move between the live ones, and a card that is not built yet stays visible with "soon" and its reason.
 *
 * @param props - The open card and the change handler.
 * @returns The radio group.
 */
export function EntryCards({ value, onChange }: Readonly<EntryCardsProps>): ReactElement {
  const t = useTranslations("designPicker.start");
  return (
    <div role="radiogroup" aria-label={t("modeGroup")} className="grid gap-4 md:grid-cols-3">
      {CARDS.map(({ mode, plan, live }) => {
        const reasonId = `entry-${mode}-reason`;
        return (
          <label
            key={mode}
            className={`relative flex min-h-36 flex-col gap-2 rounded-lg border p-5 focus-within:outline-2 focus-within:outline-focus ${
              live ? "lift press cursor-pointer" : "cursor-not-allowed opacity-70"
            } ${
              value === mode
                ? "border-primary bg-primary-soft"
                : "border-transparent bg-surface shadow-card hover:bg-surface-hover"
            }`}
          >
            <input
              type="radio"
              name="start-mode"
              value={mode}
              checked={value === mode}
              disabled={!live}
              aria-describedby={live ? undefined : reasonId}
              onChange={() => onChange(mode)}
              className="sr-only"
            />
            <span className="flex items-start justify-between gap-2">
              <strong className="text-lg font-semibold text-text">{t(`${mode}.title`)}</strong>
              <Badge tone={live ? "info" : "neutral"}>{t(`plan.${plan}`)}</Badge>
            </span>
            <span className="text-base text-muted">{t(`${mode}.text`)}</span>
            {live ? null : (
              <span id={reasonId} className="mt-auto pt-2 text-base font-semibold text-primary">
                {t("soon")}
                <span className="sr-only">: {t("scratch.reason")}</span>
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
