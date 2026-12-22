/** The order path card: the rows of the timeline with their times, the client's note and the change requests. */
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatCairoDate, formatCairoTime, formatRelativeTime, type DateLocale } from "@/shared/format";
import type { TimelineKind, TimelineRow } from "../model/timeline";

/** Props for {@link ApprovalTimeline}. */
export interface ApprovalTimelineProps {
  /** The rows, oldest first. */
  readonly rows: readonly TimelineRow[];
  /** The current time (for "sent 2 hours ago"). */
  readonly now: Date;
}

/** Dot colour per kind, from the design tokens. */
const DOT: Readonly<Record<TimelineKind, string>> = {
  sent: "bg-info",
  opened: "bg-primary",
  note: "bg-order-waiting",
  approved: "bg-success",
  change: "bg-order-fitting",
  waiting: "bg-muted",
};

/**
 * Draws one dot with its soft ring.
 *
 * @param props - The row kind.
 * @param props.kind - Which colour.
 * @returns The dot.
 */
function Dot({ kind }: Readonly<{ kind: TimelineKind }>): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-hover"
    >
      <span className={`size-2.5 rounded-full ${DOT[kind]}`} />
    </span>
  );
}

/**
 * The detail lines under a row's title: the note, the reason and the logged differences.
 *
 * @param props - The row.
 * @param props.row - The row.
 * @returns The lines, or null.
 */
function Details({ row }: Readonly<{ row: TimelineRow }>): ReactElement | null {
  const t = useTranslations("orderApproval.timeline");
  const money = useMoney();
  const locale = useLocale() as DateLocale;
  /**
   * Formats a delivery day from its ISO date.
   *
   * @param iso - `YYYY-MM-DD` or null.
   * @returns The day, or the "no date" text.
   */
  const day = (iso: string | null): string =>
    iso === null ? t("noDate") : formatCairoDate(new Date(`${iso}T12:00:00Z`), locale);
  const lines = [
    row.note,
    row.reason ? t("reason", { reason: row.reason }) : undefined,
    row.price ? t("price", { from: money(row.price.from), to: money(row.price.to) }) : undefined,
    row.due ? t("due", { from: day(row.due.from), to: day(row.due.to) }) : undefined,
    ...(row.touched ?? []).map((name) => t(name)),
  ].filter((line): line is string => line !== undefined);
  if (lines.length === 0) return null;
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block text-sm text-muted">
          {line}
        </span>
      ))}
    </>
  );
}

/**
 * Draws the time of a row: the Cairo day and clock, or "now" for the waiting row.
 *
 * @param props - The row and the language.
 * @param props.row - The row.
 * @returns The time text.
 */
function When({ row }: Readonly<{ row: TimelineRow }>): ReactElement {
  const t = useTranslations("orderApproval.timeline");
  const locale = useLocale() as DateLocale;
  if (row.at === null) return <span>{t("now")}</span>;
  const at = new Date(row.at);
  return (
    <time dateTime={row.at}>
      {formatCairoDate(at, locale)} {formatCairoTime(at, locale)}
    </time>
  );
}

/**
 * The timeline card.
 *
 * @param props - The rows and the current time.
 * @returns The card.
 */
export function ApprovalTimeline({ rows, now }: Readonly<ApprovalTimelineProps>): ReactElement {
  const t = useTranslations("orderApproval.timeline");
  const locale = useLocale() as DateLocale;
  const sent = rows.find((row) => row.kind === "sent");
  return (
    <Card title={t("title")}>
      {rows.length === 0 ? (
        <p className="text-muted">{t("empty")}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {rows.map((row) => (
            <li key={row.key} className="flex items-start gap-3 py-3">
              <Dot kind={row.kind} />
              <div className="min-w-0 flex-1">
                <strong className="block font-semibold text-text">{t(row.kind)}</strong>
                <Details row={row} />
                {row.kind === "waiting" && sent?.at ? (
                  <span className="block text-sm text-muted">
                    {t("waitingSince", { ago: formatRelativeTime(new Date(sent.at), now, locale) })}
                  </span>
                ) : null}
              </div>
              <span className="shrink-0 text-sm text-muted">
                <When row={row} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
