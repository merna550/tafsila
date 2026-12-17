/** The four cards over the table: collected, owed by clients, past due date (in the late colours), and the method split. */
import type { PaymentSummary } from "@tafsila/schemas";
import { Button, StatTile } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";
import { MethodSplitBar } from "./MethodSplitBar";

/** Props for {@link PaymentCards}. */
interface PaymentCardsProps {
  /** The summary of the period, or undefined while it loads. */
  readonly summary: PaymentSummary | undefined;
  /** Called when "see who owes" is pressed (shows the outstanding tab). */
  readonly onShowOutstanding: () => void;
}

/**
 * A number with a small line under it.
 *
 * @param props - The big text and the line.
 * @param props.main - The number text.
 * @param props.sub - The line under it.
 * @returns The value content of a tile.
 */
function Figure({ main, sub }: Readonly<{ main: string; sub: ReactNode }>): ReactElement {
  return (
    <>
      <span className="block text-2xl font-bold text-text">{main}</span>
      <span className="block text-sm font-normal text-muted">{sub}</span>
    </>
  );
}

/** Props of the tiles that read the summary. */
interface TileProps {
  /** The summary of the period, or undefined while it loads. */
  readonly summary: PaymentSummary | undefined;
}

/** What a tile shows while its numbers load. */
const DASH = "—";

/**
 * The collected card.
 *
 * @param props - The summary.
 * @returns The tile.
 */
function CollectedTile({ summary }: Readonly<TileProps>): ReactElement {
  const t = useTranslations("payments.cards");
  const money = useMoney();
  return (
    <StatTile
      label={t("collected")}
      data-card="collected"
      value={
        summary ? (
          <Figure
            main={money(summary.collectedPiastres)}
            sub={t("collectedCount", { count: summary.paymentCount })}
          />
        ) : (
          DASH
        )
      }
    />
  );
}

/**
 * The owed-by-clients card.
 *
 * @param props - The summary.
 * @returns The tile.
 */
function OwedTile({ summary }: Readonly<TileProps>): ReactElement {
  const t = useTranslations("payments.cards");
  const money = useMoney();
  return (
    <StatTile
      label={t("owed")}
      data-card="owed"
      value={
        summary ? (
          <Figure
            main={money(summary.outstandingPiastres)}
            sub={t("owedClients", { count: summary.outstandingClients })}
          />
        ) : (
          DASH
        )
      }
    />
  );
}

/**
 * The late card, in the late colours, with a link to the outstanding tab.
 *
 * @param props - The summary and the link handler.
 * @returns The tile.
 */
function LateTile({
  summary,
  onShowOutstanding,
}: Readonly<TileProps & Pick<PaymentCardsProps, "onShowOutstanding">>): ReactElement {
  const t = useTranslations("payments.cards");
  const money = useMoney();
  return (
    <StatTile
      label={<span className="font-semibold text-late-ink">{t("late")}</span>}
      data-card="late"
      className="border-late-ink! bg-late-soft!"
      value={
        summary ? (
          <>
            <Figure
              main={money(summary.late.amountPiastres)}
              sub={`${t("lateClients", { count: summary.late.clients })} · ${t("lateOrders", { count: summary.late.orders })}`}
            />
            {summary.late.clients > 0 ? (
              <Button variant="ghost" className="-ms-3 mt-1 text-late-ink" onClick={onShowOutstanding}>
                {t("lateLink")}
              </Button>
            ) : null}
          </>
        ) : (
          DASH
        )
      }
    />
  );
}

/**
 * Renders the cards; every number comes straight from the summary API for the chosen period.
 *
 * @param props - The summary and the late-card handler.
 * @returns The cards.
 */
export function PaymentCards({ summary, onShowOutstanding }: Readonly<PaymentCardsProps>): ReactElement {
  const t = useTranslations("payments.cards");
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <CollectedTile summary={summary} />
      <OwedTile summary={summary} />
      <LateTile summary={summary} onShowOutstanding={onShowOutstanding} />
      <StatTile
        label={t("method")}
        data-card="method"
        value={summary ? <MethodSplitBar split={summary.methodSplitPercent} /> : DASH}
      />
    </dl>
  );
}
