"use client";
/** The public request form: who is asking, what piece, optional note, date, measurements and photos. Mobile first, one column. */
import { MAX_REQUEST_NOTE } from "@tafsila/schemas";
import { Button, FormField, Input, Textarea } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { RequestForm as RequestFormState } from "../hooks/use-request-form";
import { MEASUREMENT_FIELDS, type RequestField } from "../model/request-form";
import { PhotoPicker } from "./PhotoPicker";

/** Props for {@link RequestForm}. */
export interface RequestFormProps {
  /** The form state and actions. */
  readonly form: RequestFormState;
}

/**
 * Renders the measurement inputs (all optional, in centimetres).
 *
 * @param props - The form state.
 * @returns The four fields in a two-column grid.
 */
function MeasurementFields({ form }: Readonly<RequestFormProps>): ReactElement {
  const t = useTranslations("publicRequest.form");
  return (
    <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
      <legend className="text-sm font-semibold text-text">{t("measurements")}</legend>
      <p className="text-sm text-muted">{t("measurementsHint")}</p>
      <div className="grid grid-cols-2 gap-3">
        {MEASUREMENT_FIELDS.map((field) => (
          <FormField
            key={field}
            label={t(`measure.${field}`)}
            error={form.errors[field] ? t(`errors.${form.errors[field]}`) : undefined}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                value={form.values[field]}
                onChange={(event) => form.edit({ [field]: event.target.value })}
              />
            )}
          </FormField>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Renders the text fields: name, phone, piece, details and date.
 *
 * @param props - The form state.
 * @returns The fields.
 */
function TextFields({ form }: Readonly<RequestFormProps>): ReactElement {
  const t = useTranslations("publicRequest.form");
  /**
   * The error text of a field, or undefined.
   *
   * @param field - The field.
   * @returns The message.
   */
  const error = (field: RequestField): string | undefined =>
    form.errors[field] ? t(`errors.${form.errors[field]}`) : undefined;
  return (
    <>
      <FormField label={t("name")} error={error("name")}>
        {(control) => (
          <Input
            {...control}
            autoComplete="name"
            value={form.values.name}
            onChange={(e) => form.edit({ name: e.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("phone")} hint={t("phoneHint")} error={error("phone")}>
        {(control) => (
          <Input
            {...control}
            type="tel"
            dir="ltr"
            autoComplete="tel"
            value={form.values.phone}
            onChange={(e) => form.edit({ phone: e.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("piece")} hint={t("pieceHint")} error={error("piece")}>
        {(control) => (
          <Input
            {...control}
            value={form.values.piece}
            onChange={(e) => form.edit({ piece: e.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("note")} hint={t("noteHint", { max: MAX_REQUEST_NOTE })} error={error("note")}>
        {(control) => (
          <Textarea
            {...control}
            value={form.values.note}
            onChange={(e) => form.edit({ note: e.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("neededBy")} error={error("neededBy")}>
        {(control) => (
          <Input
            {...control}
            type="date"
            value={form.values.neededBy}
            onChange={(e) => form.edit({ neededBy: e.target.value })}
          />
        )}
      </FormField>
    </>
  );
}

/**
 * Renders the form.
 *
 * @param props - The form state.
 * @returns The form.
 */
export function RequestForm({ form }: Readonly<RequestFormProps>): ReactElement {
  const t = useTranslations("publicRequest.form");
  return (
    <form
      noValidate
      className="relative flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <TextFields form={form} />
      <PhotoPicker
        photos={form.photos}
        onPick={form.pickPhotos}
        onRemove={form.removePhoto}
        disabled={form.pending}
      />
      <MeasurementFields form={form} />
      {/* The honeypot: out of sight and out of the tab order, so only a bot fills it. */}
      <div aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden opacity-0">
        <label>
          {t("website")}
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.values.website}
            onChange={(e) => form.edit({ website: e.target.value })}
          />
        </label>
      </div>
      {form.problem ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {form.problem}
        </p>
      ) : null}
      <Button type="submit" disabled={form.pending}>
        {form.pending ? t("sending") : t("send")}
      </Button>
      <p className="text-sm text-muted">{t("privacy")}</p>
    </form>
  );
}
