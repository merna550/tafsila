/** The message type chooser: one pill per kind, exclusive, with a reason shown on a kind that cannot be written yet. */
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { MessageKind } from "../model/target";

/** Props for {@link KindChips}. */
interface KindChipsProps {
  /** Every kind with whether it can be written now. */
  readonly options: readonly { readonly kind: MessageKind; readonly available: boolean }[];
  /** The chosen kind. */
  readonly value: MessageKind;
  /** Called with the clicked kind. */
  readonly onChange: (kind: MessageKind) => void;
}

/**
 * Renders the kinds as toggle pills (`aria-pressed`); an unavailable one is disabled and explains itself in its tooltip.
 *
 * @param props - Options, current kind and change handler.
 * @returns The group.
 */
export function KindChips({ options, value, onChange }: Readonly<KindChipsProps>): ReactElement {
  const t = useTranslations("whatsapp.dialog");
  return (
    <div role="group" aria-label={t("kindLabel")} className="flex flex-wrap gap-2">
      {options.map(({ kind, available }) => (
        <button
          key={kind}
          type="button"
          disabled={!available}
          aria-pressed={kind === value}
          title={available ? undefined : t(`unavailable.${kind}`)}
          onClick={() => onChange(kind)}
          className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            kind === value
              ? "border-primary bg-primary text-on-primary"
              : "border-line bg-surface text-text hover:bg-surface-hover"
          } ${available ? "" : "cursor-not-allowed opacity-50"}`}
        >
          {t(`kinds.${kind}`)}
        </button>
      ))}
    </div>
  );
}
