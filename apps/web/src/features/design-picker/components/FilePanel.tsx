/** Panel of the "from a photo or file" card: the drop area with the photo button, and the steps that follow an upload. */
import { ButtonLink, Reveal } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link } from "@/shared/i18n";

/** Message keys under `designPicker.start.filePanel`. */
type FilePanelKey = "dropTitle" | "dropText" | "choose" | "note" | "afterTitle" | "step1" | "step2" | "step3";

/**
 * Renders the photo button, the supported formats and what happens after upload.
 *
 * @returns The panel.
 */
export function FilePanel(): ReactElement {
  const t = useTranslations("designPicker.start");
  /**
   * Reads one message of the panel.
   *
   * @param key - Key under `filePanel`.
   * @returns The text.
   */
  const f = (key: FilePanelKey): string => t(`filePanel.${key}`);
  return (
    <Reveal className="grid gap-5 lg:grid-cols-3">
      <div className="flex flex-col items-center gap-3 lg:col-span-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary-soft/40 p-8 text-center">
        <span
          aria-hidden="true"
          className="flex size-14 items-center justify-center rounded-lg bg-primary-soft text-primary"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 15V4M8 8l4-4 4 4" />
            <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>
        </span>
        <h2 className="text-xl font-semibold text-text">{f("dropTitle")}</h2>
        <p className="text-base text-muted">{f("dropText")}</p>
        <ButtonLink asChild>
          <Link href="/designs/new/photos">{f("choose")}</Link>
        </ButtonLink>
        <p className="text-sm text-muted">{f("note")}</p>
      </div>
      <section
        aria-labelledby="after-heading"
        className="flex flex-col gap-4 self-start rounded-lg bg-surface p-5 shadow-card"
      >
        <h3 id="after-heading" className="text-lg font-semibold text-text">
          {f("afterTitle")}
        </h3>
        <ol className="flex flex-col gap-3">
          {(["step1", "step2", "step3"] as const).map((key, index) => (
            <li key={key} className="flex items-center gap-3 text-base text-text">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary"
              >
                {index + 1}
              </span>
              {f(key)}
            </li>
          ))}
        </ol>
      </section>
    </Reveal>
  );
}
