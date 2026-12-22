"use client";
/** The /reports screen: pick a report type, client, period and parts; preview it; print it on A4 or send it on WhatsApp; see the previous reports. */
import {
  REPORT_KINDS,
  type PreviewReportInput,
  type ReportKind,
} from "@tafsila/schemas";
import { Card, PageHeader, type SelectOption } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { useClients } from "@/features/clients";
import { DataState } from "@/shared/data-state";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { ReportActions } from "./components/ReportActions";
import { ReportForm } from "./components/ReportForm";
import { ReportKindCards } from "./components/ReportKindCards";
import { PreviousReports } from "./components/PreviousReports";
import { useReportSend } from "./hooks/use-report-send";
import { useFirstOrderDay, useReportPreview, useReportsList } from "./hooks/use-reports";
import { useReportsForm, type ReportsFormState } from "./hooks/use-reports-form";
import { ReportsPreview } from "./ReportsPreview";
import { isMoneyKind } from "./model/include";
import { periodProblem } from "./model/periods";
import { cairoToday } from "@/shared/format";

/** Clients offered in the picker (the API's largest page). */
const CLIENT_LIMIT = 100;
/** Previous reports shown. */
const PREVIOUS_LIMIT = 20;
/** Stands for "no information about the first order", which makes "since the first order" use the longest period. */
const UNKNOWN_FIRST_DAY = "1970-01-01";

/** Props for {@link ReportsScreen}. */
export interface ReportsScreenProps {
  /** Kind named by the link (`?kind=`), if any. */
  readonly initialKind?: string;
  /** Client named by the link (`?client=`), if any. */
  readonly initialClientId?: string;
}

/**
 * Builds the body the API takes from the form, or null while it is not valid.
 *
 * @param state - The form.
 * @returns The body.
 */
function bodyOf(state: ReportsFormState): PreviewReportInput | null {
  const isClientKind = state.kind !== "workshop_income";
  if (periodProblem(state) !== null || (isClientKind && state.clientId === "")) return null;
  return {
    kind: state.kind,
    ...(isClientKind ? { clientId: state.clientId } : {}),
    from: state.from,
    to: state.to,
    include: state.include,
  };
}

/**
 * The previous reports with their own loading and error states.
 *
 * @returns The card.
 */
function PreviousPanel(): ReactElement {
  const list = useReportsList(PREVIOUS_LIMIT);
  return (
    <DataState isPending={list.isPending} error={list.error} isEmpty={false} onRetry={() => void list.refetch()}>
      <PreviousReports items={list.data ?? []} />
    </DataState>
  );
}

/**
 * Loads the clients for the picker.
 *
 * @returns The options and whether the first page is still loading.
 */
function useClientOptions(): readonly SelectOption[] {
  const clients = useClients("", CLIENT_LIMIT);
  return useMemo(() => clients.clients.map((client) => ({ value: client.id, label: client.name })), [clients.clients]);
}

/**
 * The kinds the cards offer: once a money report answered 403, the other money reports are hidden (the chosen one stays so its message shows).
 *
 * @param kind - The chosen kind.
 * @param moneyDenied - True after a money report answered 403.
 * @returns The kinds.
 */
function visibleKinds(kind: ReportKind, moneyDenied: boolean): readonly ReportKind[] {
  return REPORT_KINDS.filter((k) => k === kind || !(moneyDenied && isMoneyKind(k)));
}

/**
 * Composes the screen.
 *
 * @param props - The kind and client a link named.
 * @returns The screen.
 */
export function ReportsScreen({ initialKind, initialClientId }: Readonly<ReportsScreenProps>): ReactElement {
  const t = useTranslations("reports");
  const dir = DIRECTION[useLocale() as AppLocale];
  const form = useReportsForm(initialKind, initialClientId);
  const { state } = form;
  const clients = useClientOptions();
  const send = useReportSend();
  const [previewInput, setPreviewInput] = useState<PreviewReportInput | null>(null);
  const [moneyDenied, setMoneyDenied] = useState(false);
  const first = useFirstOrderDay(state.kind === "workshop_income" ? "" : state.clientId);
  const preview = useReportPreview(previewInput);
  const body = bodyOf(state);
  /**
   * Runs a change of the form and drops the preview, which no longer matches it.
   *
   * @param change - The change.
   */
  const edit = (change: () => void): void => {
    change();
    setPreviewInput(null);
  };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card title={t("kindTitle")} className="flex flex-col gap-5 lg:col-span-2">
          <ReportKindCards
            kinds={visibleKinds(state.kind, moneyDenied)}
            value={state.kind}
            onChange={(kind) => edit(() => form.setKind(kind))}
            dir={dir}
          />
          <ReportForm
            {...state}
            clients={clients}
            presetBusy={first.isPending}
            problem={periodProblem(state)}
            dir={dir}
            onClient={(id) => edit(() => form.setClient(id))}
            onDay={(which, day) => edit(() => form.setDay(which, day))}
            onPreset={(preset) =>
              edit(() =>
                form.applyPreset(preset, first.isError ? UNKNOWN_FIRST_DAY : (first.data ?? cairoToday(new Date()))),
              )
            }
            onInclude={(key, on) => edit(() => form.setInclude(key, on))}
          />
          <ReportActions
            ready={body !== null}
            issuing={send.issuing}
            onPreview={() => body && setPreviewInput(body)}
            onWhatsApp={() => body && void send.sendWhatsApp(body)}
            onPrint={() => body && void send.print(body)}
          />
        </Card>
        <PreviousPanel />
      </div>
      <ReportsPreview
        report={preview.data}
        isPending={preview.isPending}
        error={preview.error}
        onRetry={() => void preview.refetch()} requested={previewInput !== null} onForbidden={() => setMoneyDenied(true)} />
    </div>
  );
}
