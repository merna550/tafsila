/** The message type chooser: one pill per kind, exclusive, with a reason shown on a kind that cannot be written yet. */
import { Chip } from "@tafsila/ui";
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
        <Chip
          key={kind}
          selected={kind === value}
          disabled={!available}
          title={available ? undefined : t(`unavailable.${kind}`)}
          onClick={() => onChange(kind)}
        >
          {t(`kinds.${kind}`)}
        </Chip>
      ))}
    </div>
  );
}
