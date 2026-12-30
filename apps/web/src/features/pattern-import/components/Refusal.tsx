"use client";
/** What the dialog shows for a file it does not open: why, what to do, and the way to another file. */
import { IMPORT_FILE_LIMITS, IMPORT_GEOMETRY_LIMITS } from "@tafsila/pattern-document";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactElement } from "react";
import type { ImportProblem } from "../model/import-state";
import { BYTES_PER_MB } from "./FileChooser";
import { Notice } from "./Notice";

/** Props of {@link Refusal}. */
interface RefusalProps {
  /** Why. */
  readonly problem: ImportProblem;
  /** Opens the file picker. */
  readonly onBrowse: () => void;
}

/**
 * Renders the refusal. A file that could be harmful is red and can explain itself; every other one is a warning.
 *
 * @param props - The reason and the handler.
 * @returns The refusal.
 */
export function Refusal({ problem, onBrowse }: Readonly<RefusalProps>): ReactElement {
  const t = useTranslations("patternImport");
  const [isExplained, setIsExplained] = useState(false);
  const whyId = useId();
  const isUnsafe = problem === "IMPORT_HAS_ENTITIES";
  return (
    <div className="flex flex-col gap-4">
      <Notice
        tone={isUnsafe ? "danger" : "warning"}
        title={t(`problems.${problem}.title`)}
        testId="import-refusal"
      >
        <p className="m-0">
          {t(`problems.${problem}.text`, {
            mb: IMPORT_FILE_LIMITS.bytes / BYTES_PER_MB,
            nodes: IMPORT_GEOMETRY_LIMITS.nodes,
          })}
        </p>
      </Notice>
      {isUnsafe && isExplained ? (
        <p id={whyId} className="m-0 text-base text-muted">
          {t("refusal.reason")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button onClick={onBrowse}>{t("refusal.another")}</Button>
        {isUnsafe ? (
          <Button
            variant="text"
            aria-expanded={isExplained}
            aria-controls={isExplained ? whyId : undefined}
            onClick={() => setIsExplained(!isExplained)}
          >
            {t("refusal.why")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
