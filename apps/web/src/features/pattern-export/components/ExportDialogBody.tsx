"use client";
/** The body and footer of the export dialog for each state: choose, running, confirm, done, error (issues #289, #550). Props in, markup out. */
import { Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import type { ApiError } from "@/shared/api";
import type { ExportKind, ExportState } from "@/shared/pattern-export";
import { ExportInstructions } from "./ExportInstructions";
import { ExportOptionList } from "./ExportOptionList";
import { ExportProgress } from "./ExportProgress";

/** Props of {@link ExportDialogBody}. */
export interface ExportDialogBodyProps {
  /** Where the export is. */
  readonly state: ExportState;
  /** What to know before the export. */
  readonly notes: ReactNode;
  /** False when there is nothing to export. */
  readonly canExport: boolean;
  /** The chosen kind. */
  readonly kind: ExportKind;
  /** Called when another kind is chosen. */
  readonly onKindChange: (kind: ExportKind) => void;
  /** Starts the build. */
  readonly onStart: () => void;
  /** Starts the build of an edited drawing although it has problems. */
  readonly onStartAnyway: () => void;
  /** Stops a running build. */
  readonly onCancel: () => void;
  /** Closes the dialog. */
  readonly onClose: () => void;
  /** Downloads the finished file again. */
  readonly onDownloadAgain: () => void;
}

/** What the dialog shows in one state. */
interface Panel {
  /** The content above the buttons. */
  readonly content: ReactNode;
  /** The buttons. */
  readonly buttons: ReactNode;
}

/** The message of the done state for each kind (A0 has no overlap, so its own text). */
const DONE_KEY = { a4: "done.pdf", a0: "done.a0", svg: "done.svg" } as const satisfies Record<
  ExportKind,
  string
>;

/**
 * Builds the panel of the done state.
 *
 * @param props - The dialog props; `state` is the done state.
 * @param t - Translator of `patternExport`.
 * @returns The panel.
 */
function donePanel(
  props: ExportDialogBodyProps,
  t: ReturnType<typeof useTranslations<"patternExport">>,
): Panel {
  const state = props.state as Extract<ExportState, { status: "done" }>;
  const pages = state.file.pageCount;
  return {
    content: (
      <>
        <p
          role="status"
          data-testid="export-done"
          className="rounded-md border border-primary bg-primary-soft px-3.5 py-2.5 text-base text-text"
        >
          {pages === null ? t("done.svg") : t(DONE_KEY[state.kind], { pages })}
        </p>
        {pages === null ? null : <ExportInstructions kind={state.kind} />}
      </>
    ),
    buttons: (
      <>
        <Button variant="secondary" onClick={props.onClose}>
          {t("close")}
        </Button>
        <Button onClick={props.onDownloadAgain} data-testid="export-download-again">
          {t("downloadAgain")}
        </Button>
      </>
    ),
  };
}

/**
 * Builds the panel of the error state.
 *
 * @param props - The dialog props.
 * @param error - The failure to show.
 * @param t - Translator of `patternExport`.
 * @param locale - Message language.
 * @returns The panel.
 */
function errorPanel(
  props: ExportDialogBodyProps,
  error: ApiError,
  t: ReturnType<typeof useTranslations<"patternExport">>,
  locale: string,
): Panel {
  return {
    content: (
      <p
        role="alert"
        data-testid="export-error"
        className="rounded-md border border-danger bg-accent-soft px-3.5 py-2.5 text-base text-text"
      >
        {error.localizedMessage(locale === "ar" ? "ar" : "en")}
      </p>
    ),
    buttons: (
      <>
        <Button variant="secondary" onClick={props.onClose}>
          {t("close")}
        </Button>
        <Button onClick={props.onStart} data-testid="export-retry">
          {t("tryAgain")}
        </Button>
      </>
    ),
  };
}

/**
 * Builds the panel that lists the problems of an edited drawing before it is exported.
 *
 * @param props - The dialog props.
 * @param problems - The failed checks.
 * @param t - Translator of `patternExport`.
 * @param locale - Message language.
 * @returns The panel.
 */
function confirmPanel(
  props: ExportDialogBodyProps,
  problems: Extract<ExportState, { status: "confirm" }>["problems"],
  t: ReturnType<typeof useTranslations<"patternExport">>,
  locale: string,
): Panel {
  return {
    content: (
      <div
        role="alert"
        data-testid="export-confirm"
        className="flex flex-col gap-2 rounded-md border border-warning bg-warning-soft px-3.5 py-2.5 text-base text-text"
      >
        <p>{t("confirm.text", { count: problems.length })}</p>
        <ul className="list-disc ps-5">
          {problems.map((problem, index) => (
            <li key={index}>{problem[locale === "ar" ? "ar" : "en"]}</li>
          ))}
        </ul>
      </div>
    ),
    buttons: (
      <>
        <Button variant="secondary" onClick={props.onClose}>
          {t("confirm.back")}
        </Button>
        <Button onClick={props.onStartAnyway} data-testid="export-anyway">
          {t("confirm.anyway")}
        </Button>
      </>
    ),
  };
}

/**
 * Picks what to show for the state.
 *
 * @param props - The dialog props.
 * @param t - Translator of `patternExport`.
 * @param locale - Message language.
 * @returns The panel.
 */
function panelFor(
  props: ExportDialogBodyProps,
  t: ReturnType<typeof useTranslations<"patternExport">>,
  locale: string,
): Panel {
  const { state } = props;
  if (state.status === "running") {
    return {
      content: <ExportProgress progress={state.progress} />,
      buttons: (
        <Button variant="secondary" onClick={props.onCancel} data-testid="export-cancel">
          {t("cancel")}
        </Button>
      ),
    };
  }
  if (state.status === "confirm") return confirmPanel(props, state.problems, t, locale);
  if (state.status === "done") return donePanel(props, t);
  if (state.status === "error") return errorPanel(props, state.error, t, locale);
  return {
    content: (
      <>
        {props.notes}
        <ExportOptionList value={props.kind} onChange={props.onKindChange} disabled={false} />
        <ExportInstructions kind={props.kind} />
      </>
    ),
    buttons: (
      <>
        <Button variant="secondary" onClick={props.onClose}>
          {t("cancel")}
        </Button>
        <Button onClick={props.onStart} disabled={!props.canExport} data-testid="export-start">
          {t("export")}
        </Button>
      </>
    ),
  };
}

/**
 * Renders the content and the buttons for the current state.
 *
 * @param props - State, chosen kind and handlers.
 * @returns The content followed by the button row.
 */
export function ExportDialogBody(props: Readonly<ExportDialogBodyProps>): ReactElement {
  const t = useTranslations("patternExport");
  const locale = useLocale();
  const panel = panelFor(props, t, locale);
  return (
    <div className="flex flex-col gap-4">
      {panel.content}
      <div className="flex flex-wrap justify-end gap-2">{panel.buttons}</div>
    </div>
  );
}
