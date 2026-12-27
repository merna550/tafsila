"use client";
/** Hook behind the create/edit order dialog: React Hook Form + Zod, the save call, field errors under the field, a success toast. */
import { zodResolver } from "@hookform/resolvers/zod";
import type { Order } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useForm, type UseFormReturn } from "react-hook-form";
import { ApiError } from "@/shared/api";
import { useApiErrorHandler } from "@/shared/error-display";
import {
  EMPTY_ORDER_FORM,
  orderFormSchema,
  orderToForm,
  type OrderFormValues,
} from "../model/order-form.schema";
import { useCreateOrder, useUpdateOrder } from "./use-order-mutations";

/** What the dialog needs. */
export interface OrderForm {
  /** The React Hook Form instance. */
  readonly form: UseFormReturn<OrderFormValues>;
  /** Submit handler for the `<form onSubmit>`. */
  readonly onSubmit: (event?: React.BaseSyntheticEvent) => void;
  /** True while the request runs. */
  readonly pending: boolean;
  /** Puts the starting values back (when the dialog opens). */
  readonly reset: (clientId?: string) => void;
}

/** Options of {@link useOrderForm}. */
export interface OrderFormOptions {
  /** The order being edited; leave out to create a new one. */
  readonly order?: Order;
  /** Runs after a successful save with the stored order. */
  readonly onSaved: (order: Order) => void;
}

/** Form fields that an API validation error can point at. */
const FIELDS: readonly string[] = [
  "clientId",
  "title",
  "price",
  "paid",
  "dueDate",
  "notes",
  "garmentType",
  "fabricNote",
  "liningNote",
  "fabricItemId",
  "liningItemId",
  "fittingDate",
  "designId",
  "patternVersionId",
  "measurementSetId",
  "chartId",
  "chartSize",
];

/**
 * Wires the dialog's form to the create or update mutation.
 *
 * @param options - The order to edit (or none) and the success callback.
 * @returns The form, its submit handler and the pending flag.
 */
export function useOrderForm({ order, onSaved }: Readonly<OrderFormOptions>): OrderForm {
  const t = useTranslations("orders.form");
  const { showToast } = useToast();
  const locale = useLocale();
  const handleError = useApiErrorHandler();
  const create = useCreateOrder();
  const update = useUpdateOrder(order?.id ?? "");
  const mutation = order ? update : create;
  const start = order ? orderToForm(order) : EMPTY_ORDER_FORM;
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: start,
    mode: "onSubmit",
  });
  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await mutation.mutateAsync(values);
      showToast({ title: order ? t("updated") : t("created"), tone: "success" });
      onSaved(saved);
    } catch (error) {
      const rule = error instanceof ApiError && values.chartId !== "" ? error.issues[0] : undefined;
      if (rule) {
        form.setError("overrideCm", { message: locale === "ar" ? rule.message_ar : rule.message_en });
        return;
      }
      const route = handleError(error, "action");
      for (const [field, message] of Object.entries(route.fieldErrors)) {
        if (FIELDS.includes(field)) form.setError(field as keyof OrderFormValues, { message });
      }
    }
  });
  return {
    form,
    onSubmit: (event) => void handleSubmit(event),
    pending: mutation.isPending,
    reset: (clientId = "") => form.reset({ ...start, clientId: order ? start.clientId : clientId }),
  };
}
