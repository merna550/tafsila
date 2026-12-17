/** The spec rows the client agrees to: piece, fabric, lining, measurements day, price and deposit, delivery day. Only rows that have a value are shown. */
import type { ApprovalSnapshot } from "@tafsila/schemas";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link SpecRows}. */
export interface SpecRowsProps {
  /** The frozen snapshot. */
  readonly snapshot: ApprovalSnapshot;
}

/** Piastres in one pound. */
const PIASTRES_PER_POUND = 100;

/**
 * Renders the rows as a definition list.
 *
 * @param props - The snapshot.
 * @returns The list.
 */
export function SpecRows({ snapshot }: Readonly<SpecRowsProps>): ReactElement {
  const t = useTranslations("clientApproval.spec");
  const format = useFormatter();
  /**
   * Formats a calendar day in the page language.
   *
   * @param iso - `YYYY-MM-DD`.
   * @returns The long date.
   */
  const day = (iso: string): string =>
    format.dateTime(new Date(`${iso}T12:00:00Z`), { dateStyle: "long", timeZone: "UTC" });
  /**
   * Formats an amount in pounds with the currency word.
   *
   * @param piastres - Amount in piastres.
   * @returns The text.
   */
  const egp = (piastres: number): string =>
    t("money", { amount: format.number(piastres / PIASTRES_PER_POUND) });
  const rows: [string, string | null][] = [
    [t("piece"), snapshot.title],
    [t("garment"), snapshot.garmentType],
    [t("fabric"), snapshot.fabricNote],
    [t("lining"), snapshot.liningNote],
    [
      t("measurements"),
      snapshot.measurementsOn ? t("measuredOn", { date: day(snapshot.measurementsOn) }) : null,
    ],
    [t("price"), egp(snapshot.pricePiastres)],
    [t("deposit"), snapshot.depositPiastres > 0 ? egp(snapshot.depositPiastres) : null],
    [t("due"), snapshot.dueDate ? day(snapshot.dueDate) : null],
  ];
  return (
    <dl className="m-0 flex flex-col divide-y divide-border">
      {rows.flatMap(([label, value]) =>
        value ? (
          <div key={label} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="m-0 text-end font-semibold text-text">{value}</dd>
          </div>
        ) : (
          []
        ),
      )}
    </dl>
  );
}
