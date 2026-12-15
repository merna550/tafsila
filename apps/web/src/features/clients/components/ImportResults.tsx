/** The search box, the rows and the over-limit warning of the import dialog. */
import { Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import type { ImportFlow } from "../model/client-import";
import { ImportRowList } from "./ImportRowList";

/** Props for {@link ImportResults}. */
interface ImportResultsProps {
  /** State of the import. */
  readonly flow: ImportFlow;
  /** True when more are selected than the plan allows. */
  readonly remainingLimit: boolean;
}

/**
 * Renders the list part.
 *
 * @param props - The flow and the over-limit flag.
 * @returns The search, list and warning.
 */
export function ImportResults({ flow, remainingLimit }: Readonly<ImportResultsProps>): ReactElement {
  const t = useTranslations("clients.import");
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flow.lines.filter((line) => !q || `${line.row.name} ${line.row.phone}`.toLowerCase().includes(q));
  }, [flow.lines, search]);
  return (
    <>
      <Input
        aria-label={t("search")}
        placeholder={t("search")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ImportRowList lines={shown} selected={flow.selected} onToggle={flow.toggle} />
      {remainingLimit ? (
        <p role="alert" className="m-0 text-sm text-danger">
          {t("overLimit", { remaining: flow.remaining ?? 0 })}
        </p>
      ) : null}
    </>
  );
}
