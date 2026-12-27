/** The "About the workshop" card: name, bio, specialty chips, price range, lead time, area, years, bulk, and the request link switch with its slug. */
import { Card, FormField, Input, Switch, Textarea, Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import {
  MAX_SPECIALTIES,
  specialtyProblem,
  toggleSpecialty,
  type ProfileField,
  type ProfileProblem,
  type ProfileValues,
} from "../model/profile-form";

/** Props for {@link AboutCard}. */
export interface AboutCardProps {
  readonly values: ProfileValues;
  readonly onChange: (changes: Partial<ProfileValues>) => void;
  readonly problems: Partial<Record<ProfileField, ProfileProblem>>;
  /** The slug can no longer change (the link was on before). */
  readonly slugLocked: boolean;
  /** Public links are on in this environment (REQUEST_LINK_PUBLIC_ENABLED); the link switch is hidden when they are off. */
  readonly requestLinkAvailable: boolean;
}

/**
 * The field and button that add a typed specialty: the button is off while the field is empty, a duplicate says so.
 *
 * @param props - The chosen specialties and the change handler.
 * @returns The field row.
 */
function SpecialtyAdder({
  value,
  onChange,
}: Readonly<{ value: readonly string[]; onChange: (next: readonly string[]) => void }>): ReactElement {
  const t = useTranslations("workshopProfile.about");
  const [draft, setDraft] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const full = value.length >= MAX_SPECIALTIES;
  /**
   * Adds the typed specialty and clears the field; a duplicate keeps the text and says so.
   */
  const add = (): void => {
    const problem = specialtyProblem(value, draft);
    if (problem === "empty") return;
    setDuplicate(problem === "duplicate");
    if (problem === "duplicate") return;
    onChange(toggleSpecialty(value, draft));
    setDraft("");
  };
  return (
    <div className="flex items-end gap-2">
      <FormField
        label={t("specialtyAdd")}
        hint={t("specialtyLimit")}
        error={duplicate ? t("specialtyDuplicate") : undefined}
        className="flex-1"
      >
        {(control) => (
          <Input
            {...control}
            value={draft}
            maxLength={40}
            disabled={full}
            onChange={(event) => {
              setDraft(event.target.value);
              setDuplicate(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
          />
        )}
      </FormField>
      <Button
        type="button"
        variant="secondary"
        onClick={add}
        disabled={specialtyProblem(value, draft) === "empty" || full}
      >
        {t("specialtyAddAction")}
      </Button>
    </div>
  );
}

/**
 * The chips of the specialties: the presets, the ones already chosen, and a field to add another.
 *
 * @param props - The chosen specialties and the change handler.
 * @returns The chip group.
 */
function Specialties({
  value,
  onChange,
}: Readonly<{ value: readonly string[]; onChange: (next: readonly string[]) => void }>): ReactElement {
  const t = useTranslations("workshopProfile.about");
  const presets = t.raw("presets") as string[];
  const chips = [...presets, ...value.filter((item) => !presets.includes(item))];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-base font-medium">{t("specialties")}</legend>
      <ul className="flex flex-wrap gap-2">
        {chips.map((chip) => {
          const on = value.includes(chip);
          return (
            <li key={chip}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChange(toggleSpecialty(value, chip))}
                className={`min-h-11 rounded-full border px-4 text-base ${on ? "border-text bg-text text-surface" : "border-line bg-surface text-text"}`}
              >
                {chip}
              </button>
            </li>
          );
        })}
      </ul>
      <SpecialtyAdder value={value} onChange={onChange} />
    </fieldset>
  );
}

/**
 * Two number fields side by side (a range), each with its own refusal text.
 *
 * @param props - Title, the two labels, values and problems.
 * @returns The pair.
 */
function RangeFields(
  props: Readonly<{
    title: string;
    labels: readonly [string, string];
    values: readonly [string, string];
    errors: readonly [string | undefined, string | undefined];
    onChange: (first: string, second: string) => void;
  }>,
): ReactElement {
  const { title, labels, values, errors, onChange } = props;
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-base font-medium">{title}</legend>
      {[0, 1].map((i) => (
        <FormField key={i} label={labels[i]} error={errors[i]}>
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              value={values[i]}
              onChange={(event) =>
                onChange(
                  i === 0 ? event.target.value : (values[0] ?? ""),
                  i === 1 ? event.target.value : (values[1] ?? ""),
                )
              }
            />
          )}
        </FormField>
      ))}
    </fieldset>
  );
}

/** Props shared by the parts of the card. */
interface PartProps {
  readonly values: ProfileValues;
  readonly onChange: (changes: Partial<ProfileValues>) => void;
  /** Text of the refusal of a field, or undefined. */
  readonly errorOf: (field: ProfileField) => string | undefined;
}

/**
 * The ranges, area, years and bulk switch.
 *
 * @param props - Values, handler and refusal texts.
 * @returns The fields.
 */
function Details({ values, onChange, errorOf }: Readonly<PartProps>): ReactElement {
  const t = useTranslations("workshopProfile.about");
  return (
    <>
      <RangeFields
        title={t("priceTitle")}
        labels={[t("priceMin"), t("priceMax")]}
        values={[values.priceMin, values.priceMax]}
        errors={[errorOf("priceMin"), errorOf("priceMax")]}
        onChange={(priceMin, priceMax) => onChange({ priceMin, priceMax })}
      />
      <RangeFields
        title={t("leadTitle")}
        labels={[t("leadMin"), t("leadMax")]}
        values={[values.leadMin, values.leadMax]}
        errors={[errorOf("leadMin"), errorOf("leadMax")]}
        onChange={(leadMin, leadMax) => onChange({ leadMin, leadMax })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label={t("area")}>
          {(control) => (
            <Input
              {...control}
              maxLength={80}
              value={values.area}
              onChange={(e) => onChange({ area: e.target.value })}
            />
          )}
        </FormField>
        <FormField label={t("years")} error={errorOf("years")}>
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              value={values.years}
              onChange={(e) => onChange({ years: e.target.value })}
            />
          )}
        </FormField>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 text-base">
        {t("bulk")}
        <Switch checked={values.acceptsBulk} onCheckedChange={(acceptsBulk) => onChange({ acceptsBulk })} />
      </label>
    </>
  );
}

/**
 * The request link switch and its slug field.
 *
 * @param props - Values, handler, refusal texts and whether the slug is locked.
 * @returns The block.
 */
function LinkSettings({
  values,
  onChange,
  errorOf,
  slugLocked,
}: Readonly<PartProps & { slugLocked: boolean }>): ReactElement {
  const t = useTranslations("workshopProfile.link");
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <h3 className="text-lg font-bold">{t("title")}</h3>
      <label className="flex min-h-11 items-center justify-between gap-3 text-base">
        <span>
          {t("switch")}
          <span className="block text-sm text-muted">{t("hint")}</span>
        </span>
        <Switch
          checked={values.requestLinkEnabled}
          onCheckedChange={(requestLinkEnabled) => onChange({ requestLinkEnabled })}
        />
      </label>
      <FormField label={t("slug")} hint={slugLocked ? t("locked") : t("slugHint")} error={errorOf("slug")}>
        {(control) => (
          <Input
            {...control}
            dir="ltr"
            maxLength={30}
            disabled={slugLocked}
            value={values.slug}
            onChange={(e) => onChange({ slug: e.target.value.toLowerCase() })}
          />
        )}
      </FormField>
    </div>
  );
}

/**
 * Renders the card.
 *
 * @param props - Values, handlers and the problems to show.
 * @returns The card.
 */
export function AboutCard({
  values,
  onChange,
  problems,
  slugLocked,
  requestLinkAvailable,
}: Readonly<AboutCardProps>): ReactElement {
  const t = useTranslations("workshopProfile");
  const errors = useTranslations("workshopProfile.errors");
  const part: PartProps = {
    values,
    onChange,
    errorOf: (field) => (problems[field] ? errors(problems[field]) : undefined),
  };
  return (
    <Card title={t("about.title")} className="flex flex-col gap-5">
      <FormField label={t("about.name")} error={part.errorOf("displayName")}>
        {(control) => (
          <Input
            {...control}
            maxLength={80}
            value={values.displayName}
            onChange={(e) => onChange({ displayName: e.target.value })}
          />
        )}
      </FormField>
      <FormField label={t("about.bio")}>
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            maxLength={600}
            placeholder={t("about.bioPlaceholder")}
            value={values.bio}
            onChange={(e) => onChange({ bio: e.target.value })}
          />
        )}
      </FormField>
      <Specialties value={values.specialties} onChange={(specialties) => onChange({ specialties })} />
      <Details {...part} />
      {requestLinkAvailable ? <LinkSettings {...part} slugLocked={slugLocked} /> : null}
    </Card>
  );
}
