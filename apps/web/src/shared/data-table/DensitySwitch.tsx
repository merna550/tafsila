"use client";
/** The comfortable / compact switch that sits in the toolbar of a list; it reads and writes the shared density. */
import { SegmentedControl } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useTableDensity } from "./table-density";

/**
 * Renders the density choice.
 *
 * @returns The segmented control.
 */
export function DensitySwitch(): ReactElement {
  const t = useTranslations("dataTable.density");
  const [density, setDensity] = useTableDensity();
  return (
    <SegmentedControl
      label={t("label")}
      value={density}
      onChange={setDensity}
      options={[
        { value: "comfortable", label: t("comfortable") },
        { value: "compact", label: t("compact") },
      ]}
    />
  );
}
