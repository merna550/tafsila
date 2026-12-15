"use client";
/** The two sources of the import dialog: the phone's contacts (where the browser has the picker) and a CSV file. */
import { Button, FormField, Input, Tabs } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { rowsFromContacts, rowsFromCsv, type ContactPicker, type CsvRows } from "../model/client-import";

/** Props for {@link ImportSources}. */
interface ImportSourcesProps {
  /** Called with the rows read from a source. */
  readonly onRows: (read: CsvRows) => void;
  /** The contacts picker. */
  readonly picker: ContactPicker;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/**
 * Renders the tabs.
 *
 * @param props - Rows handler, picker and direction.
 * @returns The tabs.
 */
export function ImportSources({ onRows, picker, dir }: Readonly<ImportSourcesProps>): ReactElement {
  const t = useTranslations("clients.import");
  const [tab, setTab] = useState(picker.supported ? "contacts" : "file");
  /** Opens the picker and passes the chosen contacts on. */
  const pickContacts = async (): Promise<void> => {
    const chosen = await picker.pick();
    if (chosen.length > 0) onRows(rowsFromContacts(chosen));
  };
  const contactsPanel = picker.supported ? (
    <Button variant="secondary" onClick={() => void pickContacts()}>
      {t("pickContacts")}
    </Button>
  ) : (
    <div className="flex flex-col items-start gap-3">
      <p className="m-0 text-sm text-muted">{t("noContacts")}</p>
      <Button variant="secondary" onClick={() => setTab("file")}>
        {t("useFile")}
      </Button>
    </div>
  );
  const filePanel = (
    <FormField label={t("file")} hint={t("fileHint")}>
      {(control) => (
        <Input
          {...control}
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void file.text().then((text) => onRows(rowsFromCsv(text)));
          }}
        />
      )}
    </FormField>
  );
  return (
    <Tabs
      label={t("sources")}
      dir={dir}
      value={tab}
      onValueChange={setTab}
      items={[
        { value: "contacts", label: t("tabs.contacts"), content: contactsPanel },
        { value: "file", label: t("tabs.file"), content: filePanel },
      ]}
    />
  );
}
