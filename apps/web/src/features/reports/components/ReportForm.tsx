/** The form of the reports screen: client, from and to dates, the period presets and the "include" checkboxes. */
import type { ReportInclude, ReportKind } from "@tafsila/schemas";
import { Checkbox, FormField, Input, Select, type SelectOption } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { INCLUDE_KEYS } from "../model/include";
import type { PeriodProblem, PresetKey } from "../model/periods";
import { PeriodPresets } from "./PeriodPresets";

/** Props for {@link ReportForm}. */
export interface ReportFormProps {
  /** The chosen kind (decides which fields show). */
  readonly kind: ReportKind;
  /** Clients to pick from. */
  readonly clients: readonly SelectOption[];
  /** The chosen client id, or empty. */
  readonly clientId: string;
  /** First day, or empty. */
  readonly from: string;
  /** Last day, or empty. */
  readonly to: string;
  /** The preset that produced the days, or null. */
  readonly preset: PresetKey | null;
  /** True while the first-order day loads. */
  readonly presetBusy: boolean;
  /** True when "since the first order" was cut to the longest period. */
  readonly capped: boolean;
  /** What is wrong with the days, or null. */
  readonly problem: PeriodProblem;
  /** The include switches. */
  readonly include: ReportInclude;
  /** Reading direction of the page. */
  readonly dir: "rtl" | "ltr";
  /** Changes the client. */
  readonly onClient: (id: string) => void;
  /** Types a day; `which` says which end. */
  readonly onDay: (which: "from" | "to", day: string) => void;
  /** Presses a preset. */
  readonly onPreset: (preset: PresetKey) => void;
  /** Switches one part on or off. */
  readonly onInclude: (key: keyof ReportInclude, on: boolean) => void;
}

/**
 * The client picker, shown for the reports that are about one client.
 *
 * @param props - Options, value and handler.
 * @param props.clients - Options.
 * @param props.value - Chosen id.
 * @param props.dir - Page direction.
 * @param props.onChange - Handler.
 * @returns The field.
 */
function ClientField({
  clients,
  value,
  dir,
  onChange,
}: Readonly<{
  clients: readonly SelectOption[];
  value: string;
  dir: "rtl" | "ltr";
  onChange: (id: string) => void;
}>): ReactElement {
  const t = useTranslations("reports.form");
  return (
    <FormField label={t("client")}>
      {(control) => (
        <Select
          {...control}
          options={clients}
          value={value === "" ? undefined : value}
          onValueChange={onChange}
          placeholder={t("clientPlaceholder")}
          dir={dir}
        />
      )}
    </FormField>
  );
}

/**
 * Renders the form.
 *
 * @param props - The values, the problem and the handlers.
 * @returns The form fields.
 */
export function ReportForm(props: Readonly<ReportFormProps>): ReactElement {
  const t = useTranslations("reports.form");
  const { kind, include, problem } = props;
  const isClientKind = kind !== "workshop_income";
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {isClientKind ? (
          <ClientField clients={props.clients} value={props.clientId} dir={props.dir} onChange={props.onClient} />
        ) : null}
        <FormField label={t("from")} error={problem === "missing" ? t("problem.missing") : undefined}>
          {(control) => (
            <Input {...control} type="date" value={props.from} onChange={(e) => props.onDay("from", e.target.value)} />
          )}
        </FormField>
        <FormField
          label={t("to")}
          error={problem === "order" || problem === "tooLong" ? t(`problem.${problem}`) : undefined}
        >
          {(control) => (
            <Input {...control} type="date" value={props.to} onChange={(e) => props.onDay("to", e.target.value)} />
          )}
        </FormField>
      </div>
      <PeriodPresets value={props.preset} onPick={props.onPreset} busy={props.presetBusy} />
      {props.capped ? <p className="text-sm text-muted">{t("capped")}</p> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1 text-sm font-semibold text-text">{t("include")}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {INCLUDE_KEYS[kind].map((key) => (
            <label key={key} className="flex min-h-11 items-center gap-2 text-base text-text">
              <Checkbox
                checked={include[key]}
                onCheckedChange={(on) => props.onInclude(key, on === true)}
                data-include={key}
              />
              {t(`includes.${key}`)}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
