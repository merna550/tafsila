/** The report type picker: one card per kind (title and one line), one chosen. */
import type { ReportKind } from "@tafsila/schemas";
import { Radio, RadioGroup } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link ReportKindCards}. */
interface ReportKindCardsProps {
  /** The kinds to offer, in order. */
  readonly kinds: readonly ReportKind[];
  /** The chosen kind. */
  readonly value: ReportKind;
  /** Called with the new kind. */
  readonly onChange: (kind: ReportKind) => void;
  /** Reading direction of the page. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the cards as a radio group (arrow keys move the choice).
 *
 * @param props - The kinds, the choice and the handler.
 * @returns The cards.
 */
export function ReportKindCards({ kinds, value, onChange, dir }: Readonly<ReportKindCardsProps>): ReactElement {
  const t = useTranslations("reports");
  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as ReportKind)}
      dir={dir}
      aria-label={t("kindLabel")}
      className="grid gap-3 sm:grid-cols-2"
    >
      {kinds.map((kind) => (
        <label
          key={kind}
          className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-4 ${
            kind === value ? "border-2 border-primary bg-primary-soft" : "border-transparent bg-surface shadow-card"
          }`}
        >
          <span className="flex flex-col gap-1">
            <strong className="text-base text-text">{t(`kinds.${kind}.title`)}</strong>
            <span className="text-sm text-muted">{t(`kinds.${kind}.hint`)}</span>
          </span>
          <Radio value={kind} data-kind={kind} aria-label={t(`kinds.${kind}.title`)} />
        </label>
      ))}
    </RadioGroup>
  );
}
