/** The three entry cards of /designs/new as one radio group: from my designs, from a photo or file, from scratch (soon). */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { StartMode } from "../model/start-mode";

/** The cards in screen order, with whether they open today. */
const CARDS: readonly { readonly mode: StartMode; readonly live: boolean }[] = [
  { mode: "library", live: true },
  { mode: "file", live: true },
  { mode: "scratch", live: false },
];

/** Line icons of the cards (grid of designs, upload, pencil). */
const CARD_ICONS: Readonly<Record<StartMode, ReactElement>> = {
  library: (
    <>
      <rect x="3" y="4" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="4" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="14" width="7.5" height="7" rx="1.5" />
      <rect x="13.5" y="14" width="7.5" height="7" rx="1.5" />
    </>
  ),
  file: (
    <>
      <path d="M12 15V4M8 8l4-4 4 4" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  scratch: (
    <>
      <path d="M3 21l3.5-1 12-12a2.1 2.1 0 0 0-3-3l-12 12z" />
      <path d="M14 6l3 3" />
    </>
  ),
};

/**
 * Renders the icon tile of a card.
 *
 * @param props - The card.
 * @returns The tile.
 */
function CardIcon({ mode }: Readonly<{ mode: StartMode }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {CARD_ICONS[mode]}
      </svg>
    </span>
  );
}

/** Props for {@link EntryCards}. */
interface EntryCardsProps {
  /** The open card, or null while it is not known yet. */
  readonly value: StartMode | null;
  /** Called with the card the user picks. */
  readonly onChange: (mode: StartMode) => void;
}

/**
 * Renders the entry cards as compact rows (icon, title, one line); arrow keys move between the live ones, and a card that is not built yet stays visible with "soon" and its reason.
 *
 * @param props - The open card and the change handler.
 * @returns The radio group.
 */
export function EntryCards({ value, onChange }: Readonly<EntryCardsProps>): ReactElement {
  const t = useTranslations("designPicker.start");
  return (
    <div role="radiogroup" aria-label={t("modeGroup")} className="grid gap-4 md:grid-cols-3">
      {CARDS.map(({ mode, live }) => {
        const reasonId = `entry-${mode}-reason`;
        return (
          <label
            key={mode}
            className={`relative flex items-center gap-4 rounded-lg border p-4 focus-within:outline-2 focus-within:outline-focus ${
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
            <CardIcon mode={mode} />
            <span className="flex min-w-0 flex-col gap-0.5">
              <strong className="text-base font-semibold text-text">{t(`${mode}.title`)}</strong>
              <span className="text-sm text-muted">{t(`${mode}.text`)}</span>
              {live ? null : (
                <span id={reasonId} className="text-sm font-semibold text-primary">
                  {t("soon")}
                  <span className="sr-only">: {t("scratch.reason")}</span>
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
