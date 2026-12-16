"use client";
/** The movement dialog wired to its state: it holds the form (values, checks, save) and hands it to the presentational dialog. */
import type { ReactElement } from "react";
import { MovementDialogView, type MovementDialogViewProps } from "./components/MovementDialogView";
import { useMovementForm, type MovementKind } from "./hooks/use-movement-form";

export type { MovementKind };

/** Props for {@link MovementDialog}: everything the view takes except the form. */
export type MovementDialogProps = Omit<MovementDialogViewProps, "form">;

/**
 * Renders the dialog for one kind of movement and saves it when confirmed.
 *
 * @param props - Kind, the chosen item or the choices, orders and handlers.
 * @returns The dialog.
 */
export function MovementDialog(props: Readonly<MovementDialogProps>): ReactElement {
  const { kind, item, items = [], fixedOrderId, onClose } = props;
  const form = useMovementForm({ kind, item, items, fixedOrderId, onDone: onClose });
  return <MovementDialogView {...props} form={form} />;
}
