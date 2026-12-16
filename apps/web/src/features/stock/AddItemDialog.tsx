"use client";
/** The add-item dialog wired to its state: it holds the form (values, checks, save) and hands it to the presentational dialog. */
import type { ReactElement } from "react";
import { AddItemDialogView, type AddItemDialogViewProps } from "./components/AddItemDialogView";
import { useItemForm } from "./hooks/use-item-form";

/**
 * Renders the dialog and creates the item when confirmed.
 *
 * @param props - Close handler and direction.
 * @returns The dialog.
 */
export function AddItemDialog(props: Readonly<Omit<AddItemDialogViewProps, "form">>): ReactElement {
  const form = useItemForm(props.onClose);
  return <AddItemDialogView {...props} form={form} />;
}
