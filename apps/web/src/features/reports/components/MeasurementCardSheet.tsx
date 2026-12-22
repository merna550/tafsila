/** The body of a measurement card: the client and her newest set of measurements in centimetres. */
import { MEASUREMENT_FIELDS, type MeasurementCard } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { mmToCmText } from "@/shared/format";

/**
 * Renders the card; with no saved set it says so.
 *
 * @param props - The card data.
 * @param props.report - The card data.
 * @returns The card body.
 */
export function MeasurementCardSheet({ report }: Readonly<{ report: MeasurementCard }>): ReactElement {
  const t = useTranslations("reports.sheet.card");
  const tLabel = useTranslations("measurements.labels");
  const set = report.set;
  return (
    <>
      <div className="flex flex-col gap-1" data-testid="report-client">
        <strong className="text-xl text-text">{report.client.name}</strong>
        {report.client.phone ? (
          <bdi dir="ltr" className="text-sm text-muted">
            {report.client.phone}
          </bdi>
        ) : null}
      </div>
      {set === null ? (
        <p className="text-sm text-muted" data-testid="report-card-empty">
          {t("empty")}
        </p>
      ) : (
        <section className="flex flex-col gap-2" data-testid="report-measurements">
          <h2 className="text-lg font-bold text-text">
            {set.label}
            {set.sizeLabel ? <span className="text-sm font-normal text-muted"> · {set.sizeLabel}</span> : null}
          </h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            {MEASUREMENT_FIELDS.filter((field) => set.measurements[field] !== undefined).map((field) => (
              <div key={field} className="flex justify-between gap-2 border-b border-line py-1">
                <dt className="text-muted">{tLabel(field)}</dt>
                <dd className="font-semibold text-text">
                  {mmToCmText(set.measurements[field] as number)} {t("unit")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {report.include.notes && report.client.notes ? (
        <p className="text-sm text-text" data-testid="report-notes">
          <strong>{t("notes")}: </strong>
          {report.client.notes}
        </p>
      ) : null}
    </>
  );
}
