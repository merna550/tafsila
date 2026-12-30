"use client";
/** The import dialog: choose a file, look at what was found, answer, and open the drawing (FR-EDIT-10, board EditorDraw). */
import { Button, Dialog, Spinner } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useRef, type ReactElement } from "react";
import type { ImportFlow } from "../hooks/use-import-pattern";
import { openQuestion } from "../model/import-state";
import { FileChooser } from "./FileChooser";
import { ImportQuestions } from "./ImportQuestions";
import { Refusal } from "./Refusal";

/** Props of {@link ImportPatternDialog}. */
interface ImportPatternDialogProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it asks to close; the import then starts again. */
  readonly onClose: () => void;
  /** The import. */
  readonly flow: ImportFlow;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * The buttons and, while a question is open, the line that says which one.
 *
 * @param props - The import and the close handler.
 * @returns The footer.
 */
function ImportFooter({
  flow,
  onClose,
}: Readonly<Pick<ImportPatternDialogProps, "flow" | "onClose">>): ReactElement {
  const t = useTranslations("patternImport");
  const { step, isSaving } = flow;
  const question = step.kind === "ready" ? openQuestion(step.file.drawing, step.answers) : null;
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={flow.submit}
          disabled={step.kind !== "ready" || question !== null || isSaving}
          aria-describedby={question ? "import-open-question" : undefined}
          data-testid="import-submit"
        >
          {isSaving ? t("saving") : t("submit")}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
      {question ? (
        <p id="import-open-question" className="m-0 text-sm text-muted" data-testid="import-open-question">
          {t(`open.${question}`)}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Renders the dialog.
 *
 * @param props - Open state, the import and the direction.
 * @returns The dialog.
 */
export function ImportPatternDialog({
  open,
  onClose,
  flow,
  dir,
}: Readonly<ImportPatternDialogProps>): ReactElement {
  const t = useTranslations("patternImport");
  const input = useRef<HTMLInputElement>(null);
  const { step, isSaving } = flow;
  /** Opens the file picker. */
  const browse = (): void => {
    input.current?.click();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      dir={dir}
      width="wide"
      title={t("title")}
      description={t("description")}
      closeLabel={t("close")}
      footer={step.kind === "ready" ? <ImportFooter flow={flow} onClose={onClose} /> : null}
    >
      <div className="flex flex-col gap-4" data-testid="import-dialog">
        <input
          ref={input}
          type="file"
          accept=".svg,image/svg+xml"
          hidden
          aria-label={t("drop.choose")}
          data-testid="import-file"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            // The same file can be chosen again after it was changed.
            event.target.value = "";
            if (file) flow.choose(file);
          }}
        />
        {step.kind === "refused" ? (
          <Refusal problem={step.problem} onBrowse={browse} />
        ) : (
          <FileChooser
            onFile={flow.choose}
            onBrowse={browse}
            disabled={isSaving || step.kind === "reading"}
          />
        )}
        {step.kind === "reading" ? <Spinner label={t("reading")} /> : null}
        {step.kind === "ready" ? (
          <ImportQuestions step={step} onAnswer={flow.answer} disabled={isSaving} dir={dir} />
        ) : null}
      </div>
    </Dialog>
  );
}
