"use client";
/** Holds the new-chart form state: mounted only while the dialog is open, so every opening starts with an empty form. */
import type { CreateSizeChartInput, WorkshopSizeChartItem } from "@tafsila/schemas";
import type { ReactElement } from "react";
import { NewSizeChartDialog } from "./components/NewSizeChartDialog";
import { useNewChartForm } from "./hooks/use-new-chart-form";
import type { SourceKind } from "./model/chart-types";

/** Props for {@link NewChartDialogContainer}. */
interface NewChartDialogContainerProps {
  /** Every chart, the standard one included. */
  readonly items: readonly WorkshopSizeChartItem[];
  /** Where the form starts. */
  readonly initialSource: SourceKind;
  /** Called when it asks to close. */
  readonly onClose: () => void;
  /** Called with the chart to create. */
  readonly onCreate: (input: CreateSizeChartInput) => void;
  /** True while creating. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Prepares the form state and renders the dialog.
 *
 * @param props - Charts, starting source and handlers.
 * @returns The dialog.
 */
export function NewChartDialogContainer({
  items,
  initialSource,
  ...rest
}: Readonly<NewChartDialogContainerProps>): ReactElement {
  const form = useNewChartForm(items, initialSource);
  return <NewSizeChartDialog form={form} {...rest} />;
}
