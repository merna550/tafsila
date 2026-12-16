/** Body of the WhatsApp dialog: the kind chips, the editable text and a preview bubble beside it. */
import { Textarea } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { MessageKind } from "../model/target";
import { KindChips } from "./KindChips";

/** Props for {@link MessageDialogBody}. */
interface MessageDialogBodyProps {
  /** Every kind with whether it can be written now. */
  readonly options: readonly { readonly kind: MessageKind; readonly available: boolean }[];
  /** The chosen kind. */
  readonly kind: MessageKind;
  /** Called with the clicked kind. */
  readonly onKind: (kind: MessageKind) => void;
  /** The message text now. */
  readonly text: string;
  /** Called with the edited text. */
  readonly onText: (text: string) => void;
  /** True when the client has no phone: a hint says why "open" is off. */
  readonly noPhone: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Lays the form and the preview side by side (stacked on a phone).
 *
 * @param props - Kinds, text and handlers.
 * @returns The body.
 */
export function MessageDialogBody({
  options,
  kind,
  onKind,
  text,
  onText,
  noPhone,
  dir,
}: Readonly<MessageDialogBodyProps>): ReactElement {
  const t = useTranslations("whatsapp.dialog");
  return (
    <div className="flex flex-col gap-5 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-text">{t("kindLabel")}</span>
          <KindChips options={options} value={kind} onChange={onKind} />
        </div>
        <label className="flex flex-col gap-2 text-sm text-text">
          <span className="font-semibold">{t("textLabel")}</span>
          <Textarea dir={dir} rows={6} value={text} onChange={(event) => onText(event.target.value)} />
        </label>
        <p
          className={noPhone ? "text-sm text-late-ink" : "text-sm text-muted"}
          role={noPhone ? "alert" : undefined}
        >
          {noPhone ? t("noPhone") : t("help")}
        </p>
      </div>
      <section
        aria-label={t("previewLabel")}
        className="flex flex-col gap-3 rounded-md bg-surface-hover p-4 md:w-64 md:shrink-0"
      >
        <h3 className="text-center text-sm text-muted">{t("previewLabel")}</h3>
        <p
          data-testid="whatsapp-preview"
          dir={dir}
          className="whitespace-pre-wrap rounded-md bg-order-ready-soft p-3 text-sm text-order-ready-ink"
        >
          {text}
        </p>
      </section>
    </div>
  );
}
