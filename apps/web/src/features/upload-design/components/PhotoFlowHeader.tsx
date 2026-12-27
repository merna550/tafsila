/** The header shared by the three photo-flow screens: title, exit link and the four steps (photo, review, measurements, pattern). */
import { BUTTON_VARIANT_CLASSES, CheckIcon, CloseIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** The steps of the flow, in order. */
const STEPS = ["photo", "review", "measurements", "pattern"] as const;

/** One step of the flow. */
type Step = (typeof STEPS)[number];

/**
 * Tells where a step stands against the current one.
 *
 * @param index - Position of the step.
 * @param position - Position of the current step.
 * @returns "done", "current" or "upcoming".
 */
function stateOf(index: number, position: number): "done" | "current" | "upcoming" {
  if (index < position) return "done";
  return index === position ? "current" : "upcoming";
}

/** Props for {@link PhotoFlowHeader}. */
interface PhotoFlowHeaderProps {
  /** The step the user is on; the ones before it are done, the ones after it are upcoming. */
  readonly current: "photo" | "review";
}

/**
 * Renders the marker of one step: a check when done, its number otherwise; the state is also in the text, never colour alone.
 *
 * @param props - The step, its position and the current step.
 * @returns The list item.
 */
function StepItem({
  step,
  index,
  current,
}: Readonly<{ step: Step; index: number; current: Step }>): ReactElement {
  const t = useTranslations("uploadDesign.header");
  const position = STEPS.indexOf(current);
  const state = stateOf(index, position);
  const text = {
    done: "font-semibold text-success",
    current: "font-bold text-primary",
    upcoming: "text-muted",
  }[state];
  const badge = {
    done: "bg-success text-on-primary",
    current: "bg-primary text-on-primary",
    upcoming: "bg-surface-hover text-muted",
  }[state];
  return (
    <li
      data-state={state}
      aria-current={state === "current" ? "step" : undefined}
      className={`flex items-center gap-2 text-sm ${text}`}
    >
      <span
        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${badge}`}
      >
        {state === "done" ? <CheckIcon className="size-3.5" /> : index + 1}
      </span>
      <span>{t(step)}</span>
      {state === "done" ? <span className="sr-only">{t("done")}</span> : null}
    </li>
  );
}

/**
 * Renders the title, the exit link to the designs and the four-step indicator.
 *
 * @param props - The current step.
 * @returns The header.
 */
export function PhotoFlowHeader({ current }: Readonly<PhotoFlowHeaderProps>): ReactElement {
  const t = useTranslations("uploadDesign.header");
  return (
    <header className="flex flex-col gap-3 border-b border-line pb-4">
      <div className="flex items-center justify-between gap-3">
        <p className="m-0 text-xl font-bold text-text">{t("title")}</p>
        <Link
          href="/designs"
          className={`inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-focus ${BUTTON_VARIANT_CLASSES.secondary}`}
        >
          {t("exit")}
          <CloseIcon className="size-4" />
        </Link>
      </div>
      <nav aria-label={t("steps")}>
        <ol className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0">
          {STEPS.map((step, index) => (
            <StepItem key={step} step={step} index={index} current={current} />
          ))}
        </ol>
      </nav>
    </header>
  );
}
