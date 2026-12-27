"use client";
/** The add-item dialog wired to its state: it holds the form (values, checks, save) and hands it to the presentational dialog. */
import type { ReactElement } from "react";
import { AddItemDialogView, type AddItemDialogViewProps } from "./components/AddItemDialogView";
import { useItemForm, type ItemFormOptions } from "./hooks/use-item-form";

/** Props for {@link AddItemDialog}: close handler and direction, and optionally what to start with and who to tell. */
export type AddItemDialogProps = Omit<AddItemDialogViewProps, "form"> & ItemFormOptions;

/**
 * Renders the dialog and creates the item when confirmed.
 *
 * @param props - Close handler, direction, starting values and the callback that receives the new item.
 * @returns The dialog.
 */
export function AddItemDialog({ initial, onCreated, ...view }: Readonly<AddItemDialogProps>): ReactElement {
  const form = useItemForm(view.onClose, { initial, onCreated });
  return <AddItemDialogView {...view} form={form} />;
}
