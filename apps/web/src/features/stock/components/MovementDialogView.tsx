/** Dialog to log a purchase, use stock on an order, or adjust a count: one form whose fields follow the kind of movement. */
import { stockItemLabel } from "@tafsila/utils";
import type { StockItem } from "@tafsila/schemas";
import { Button, Dialog, FormField, Input, Select } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import type { MovementForm, MovementKind } from "../model/form-state";
import { LockedOrderCard, type LockedOrderCardProps } from "./LockedOrderCard";
import type { StockOrderOption } from "./StockOrderOption";

/** Props for {@link MovementDialogView}. */
export interface MovementDialogViewProps {
  /** Purchase, use on an order, or adjustment. */
  readonly kind: MovementKind;
  /** Called when it asks to close. */
  readonly onClose: () => void;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
  /** The item when it is already chosen (a row button); leave out to pick one. */
  readonly item?: StockItem;
  /** Items to pick from when none is chosen. */
  readonly items?: readonly StockItem[];
  /** Orders a use can be put on. */
  readonly orders?: readonly StockOrderOption[];
  /** The order when it is already chosen (the order page); the picker is then locked. */
  readonly fixedOrderId?: string;
  /** The dialog's state, from `useMovementForm`. */
  readonly form: MovementForm;
}

/** Props for {@link Pickers}. */
interface PickersProps extends Pick<MovementDialogViewProps, "dir" | "kind" | "fixedOrderId" | "form"> {
  readonly items: readonly StockItem[];
  readonly orders: readonly StockOrderOption[];
  readonly itemFixed: boolean;
}

/**
 * The fixed order when it carries enough to be shown as a card.
 *
 * @param orders - The orders the dialog was given.
 * @param fixedOrderId - The id of the locked order, if any.
 * @returns The order with its number, title and client, or null.
 */
function lockedOrderOf(
  orders: readonly StockOrderOption[],
  fixedOrderId: string | undefined,
): LockedOrderCardProps["order"] | null {
  const fixed = orders.find((order) => order.id === fixedOrderId);
  if (!fixed?.number || !fixed.title || !fixed.client) return null;
  return { ...fixed, number: fixed.number, title: fixed.title, client: fixed.client };
}

/**
 * The item picker (when no item is chosen yet) and the order picker of a use.
 *
 * @param props - Choices and the form state.
 * @returns The fields.
 */
function Pickers({
  dir,
  kind,
  fixedOrderId,
  form,
  items,
  orders,
  itemFixed,
}: Readonly<PickersProps>): ReactElement {
  const t = useTranslations("stock.movement");
  const tErrors = useTranslations("stock.errors");
  const orderError = form.errors.orderId ? tErrors(form.errors.orderId) : undefined;
  const lockedOrder = lockedOrderOf(orders, fixedOrderId);
  return (
    <>
      {itemFixed ? null : (
        <FormField label={t("item")}>
          {(control) => (
            <Select
              {...control}
              dir={dir}
              value={form.chosen}
              onValueChange={form.setChosen}
              placeholder={t("pickItem")}
              options={items.map((item) => ({ value: item.id, label: stockItemLabel(item) }))}
            />
          )}
        </FormField>
      )}
      {kind === "use" && lockedOrder ? <LockedOrderCard order={lockedOrder} /> : null}
      {kind === "use" && !lockedOrder ? (
        <FormField label={t("order")} error={orderError}>
          {(control) => (
            <Select
              {...control}
              dir={dir}
              value={form.values.orderId}
              disabled={fixedOrderId !== undefined}
              onValueChange={(id) => form.edit({ orderId: id })}
              placeholder={t("pickOrder")}
              options={orders.map((order) => ({ value: order.id, label: order.label }))}
            />
          )}
        </FormField>
      ) : null}
    </>
  );
}

/**
 * A text field of the form bound to one value.
 *
 * @param props - Label, hint, error text, the value and its setter.
 * @returns The field.
 */
function ValueField(
  props: Readonly<{
    label: string;
    hint?: string;
    error?: string;
    value: string;
    numeric: boolean;
    placeholder?: string;
    onChange: (value: string) => void;
  }>,
): ReactElement {
  const { label, hint, error, value, numeric, placeholder, onChange } = props;
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => (
        <Input
          autoComplete="off"
          inputMode={numeric ? "decimal" : undefined}
          dir={numeric ? "ltr" : undefined}
          placeholder={placeholder}
          {...control}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  );
}

/**
 * The quantity field and the fields only some kinds have: cost for a purchase, a reason for an adjustment.
 *
 * @param props - The kind and the form state.
 * @returns The fields.
 */
function AmountFields({ kind, form }: Readonly<{ kind: MovementKind; form: MovementForm }>): ReactElement {
  const t = useTranslations("stock.movement");
  const tErrors = useTranslations("stock.errors");
  const unit = form.target?.unit ?? "cm";
  /**
   * Text of the problem on a field, if any.
   *
   * @param field - The field.
   * @returns The message, or undefined.
   */
  const error = (field: "quantity" | "cost" | "note"): string | undefined =>
    form.errors[field] ? tErrors(form.errors[field]) : undefined;
  return (
    <>
      <ValueField
        label={t(`quantity.${kind}.${unit}`)}
        hint={kind === "adjust" ? t("adjustHint") : undefined}
        error={error("quantity")}
        placeholder={kind === "use" ? t("quantityExample") : undefined}
        value={form.values.quantity}
        numeric
        onChange={(quantity) => form.edit({ quantity })}
      />
      {kind === "purchase" ? (
        <ValueField
          label={t(`cost.${unit}`)}
          hint={t("costHint")}
          error={error("cost")}
          value={form.values.cost}
          numeric
          onChange={(cost) => form.edit({ cost })}
        />
      ) : null}
      {kind === "adjust" ? (
        <ValueField
          label={t("note")}
          hint={t("noteHint")}
          error={error("note")}
          value={form.values.note}
          numeric={false}
          onChange={(note) => form.edit({ note })}
        />
      ) : null}
    </>
  );
}

/**
 * Renders the dialog for one kind of movement.
 *
 * @param props - Kind, the chosen item or the choices, orders, the form state and handlers.
 * @returns The dialog.
 */
export function MovementDialogView(props: Readonly<MovementDialogViewProps>): ReactElement {
  const { kind, onClose, dir, item, items = [], orders = [], fixedOrderId, form } = props;
  const t = useTranslations("stock.movement");
  const title = t(`title.${kind}`);
  const formId = useId();
  return (
    <Dialog
      open
      sectioned
      onOpenChange={(open) => (open ? undefined : onClose())}
      dir={dir}
      title={item ? `${title} · ${stockItemLabel(item)}` : title}
      description={kind === "use" && fixedOrderId ? t("useSubtitle") : undefined}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={form.pending}>
            {t(`confirm.${kind}`)}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.save();
        }}
      >
        <Pickers
          dir={dir}
          kind={kind}
          fixedOrderId={fixedOrderId}
          form={form}
          items={items}
          orders={orders}
          itemFixed={item !== undefined}
        />
        <AmountFields kind={kind} form={form} />
        {form.problem ? (
          <p role="alert" className="rounded-md bg-late-soft px-3 py-2 text-sm font-semibold text-late-ink">
            {form.problem}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
