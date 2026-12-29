"use client";
/** The translated texts of the table pager, shared by every list that pages. */
import type { TablePaginationProps } from "@tafsila/ui";
import { useTranslations } from "next-intl";

/**
 * Builds the pager labels in the page language.
 *
 * @returns The `labels` prop of `TablePagination`.
 */
export function usePaginationLabels(): TablePaginationProps["labels"] {
  const t = useTranslations("dataTable.pagination");
  return {
    navigation: t("navigation"),
    previous: t("previous"),
    next: t("next"),
    page: (page) => t("page", { page }),
    range: (from, to, total) => t("range", { from, to, total }),
  };
}
