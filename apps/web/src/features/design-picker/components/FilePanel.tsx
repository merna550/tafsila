/** Panel of the "from a photo or file" card: the photo path, the imported SVG files, and the formats that wait for the editor, shown disabled with "soon". */
import { Badge, Button, ButtonLink, Reveal } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { ImportedDrawings } from "@/features/pattern-import";
import { Link } from "@/shared/i18n";

/** Formats that are not built yet, shown disabled (never hidden). */
const SOON_FORMATS = ["formatPdf", "formatDxf", "formatTrace"] as const;
/** Formats that work today. */
const LIVE_FORMATS = ["formatPhoto", "formatSvg"] as const;

/** Message keys under `designPicker.start.filePanel`. */
type FilePanelKey =
  | "title"
  | "dropTitle"
  | "dropText"
  | "choose"
  | "note"
  | "formats"
  | "afterTitle"
  | "step1"
  | "step2"
  | "step3"
  | "step4"
  | (typeof LIVE_FORMATS)[number]
  | (typeof SOON_FORMATS)[number];

/**
 * Renders the photo button, the imported files, the supported formats and what happens after upload.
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
    <Reveal className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold text-text">{f("title")}</h2>
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-line bg-background p-5">
        <strong className="text-base font-semibold text-text">{f("dropTitle")}</strong>
        <p className="text-base text-muted">{f("dropText")}</p>
        <ButtonLink asChild>
          <Link href="/designs/new/photos">{f("choose")}</Link>
        </ButtonLink>
        <p className="text-sm text-muted">{f("note")}</p>
      </div>
      <ImportedDrawings />
      <section aria-labelledby="formats-heading" className="flex flex-col gap-2">
        <h3 id="formats-heading" className="text-base font-semibold text-text">
          {f("formats")}
        </h3>
        <ul className="flex flex-wrap gap-2">
          {LIVE_FORMATS.map((key) => (
            <li key={key}>
              <Badge tone="info" className="min-h-8 px-3 text-sm">
                {f(key)}
              </Badge>
            </li>
          ))}
          {SOON_FORMATS.map((key) => (
            <li key={key}>
              <Button variant="secondary" disabled aria-label={`${f(key)}: ${t("soon")}`}>
                {f(key)} · {t("soon")}
              </Button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="after-heading" className="flex flex-col gap-2">
        <h3 id="after-heading" className="text-base font-semibold text-text">
          {f("afterTitle")}
        </h3>
        <ol className="list-decimal ps-6 text-base text-muted">
          {(["step1", "step2", "step3"] as const).map((key) => (
            <li key={key}>{f(key)}</li>
          ))}
          <li aria-disabled="true" className="opacity-70">
            {f("step4")}
          </li>
        </ol>
      </section>
    </Reveal>
  );
}
