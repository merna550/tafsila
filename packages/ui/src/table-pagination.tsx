"use client";
/** Pagination footer of a table: "Showing 1-20 of 24", previous, numbered pages, next. */
import type { ReactElement } from "react";
import { Button } from "./button";
import { cx } from "./styles";

/** Computed window of a page. */
export interface PageRange {
  /** The page, clamped into 1..pages. */
  readonly page: number;
  /** Total number of pages (at least 1). */
  readonly pages: number;
  /** 1-based number of the first row on the page (0 when empty). */
  readonly from: number;
  /** 1-based number of the last row on the page. */
  readonly to: number;
}

/**
 * Computes which rows a page shows; a page beyond the end is clamped to the last page.
 *
 * @param page - Requested 1-based page.
 * @param pageSize - Rows per page.
 * @param total - Total rows.
 * @returns The clamped page, the page count and the row window.
 * @example
 * pageRange(2, 20, 24); // { page: 2, pages: 2, from: 21, to: 24 }
 */
export function pageRange(page: number, pageSize: number, total: number): PageRange {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  if (total === 0) return { page: current, pages, from: 0, to: 0 };
  return {
    page: current,
    pages,
    from: (current - 1) * pageSize + 1,
    to: Math.min(current * pageSize, total),
  };
}

/** Props for {@link TablePagination}. */
export interface TablePaginationProps {
  /** Current 1-based page. */
  readonly page: number;
  /** Rows per page. */
  readonly pageSize: number;
  /** Total rows. */
  readonly total: number;
  /** Called with the new page. */
  readonly onPageChange: (page: number) => void;
  /** Texts (already translated). */
  readonly labels: {
    readonly range: (from: number, to: number, total: number) => string;
    readonly previous: string;
    readonly next: string;
    readonly page: (page: number) => string;
    readonly navigation: string;
  };
}

/** Up to this many pages, every number is shown. */
const ALL_PAGES_UP_TO = 7;

/**
 * The page numbers to show: all of them up to seven pages, otherwise the first, the last and the ones near the current page (`null` is a gap).
 *
 * @param page - Current 1-based page.
 * @param pages - Total pages.
 * @returns Page numbers and gaps, in order.
 * @example
 * pageWindow(5, 20); // [1, null, 4, 5, 6, null, 20]
 */
export function pageWindow(page: number, pages: number): (number | null)[] {
  if (pages <= ALL_PAGES_UP_TO) return Array.from({ length: pages }, (_, index) => index + 1);
  const shown = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...shown].sort((a, b) => a - b);
  return sorted.flatMap((n, index) => (index > 0 && n - (sorted[index - 1] ?? 0) > 1 ? [null, n] : [n]));
}

/**
 * Renders the footer: the count at one side and, with more than one page, previous, numbered pages and next at the other; nothing when there are no rows.
 *
 * @param props - Page, size, total, handler and labels.
 * @returns The footer, or null.
 * @example
 * <Table footer={<TablePagination page={page} pageSize={20} total={24} onPageChange={setPage} labels={labels} />} ... />
 */
export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  labels,
}: Readonly<TablePaginationProps>): ReactElement | null {
  const range = pageRange(page, pageSize, total);
  if (total === 0) return null;
  return (
    <nav aria-label={labels.navigation} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">{labels.range(range.from, range.to, total)}</p>
      {range.pages === 1 ? null : (
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            disabled={range.page === 1}
            onClick={() => onPageChange(range.page - 1)}
          >
            {labels.previous}
          </Button>
          {pageWindow(range.page, range.pages).map((number, index) =>
            number === null ? (
              <span key={`gap-${String(index)}`} aria-hidden="true" className="px-1 text-muted">
                …
              </span>
            ) : (
              <Button
                key={number}
                variant={number === range.page ? "primary" : "secondary"}
                aria-current={number === range.page ? "page" : undefined}
                aria-label={labels.page(number)}
                className={cx("w-11 px-0")}
                onClick={() => onPageChange(number)}
              >
                {number}
              </Button>
            ),
          )}
          <Button
            variant="secondary"
            disabled={range.page === range.pages}
            onClick={() => onPageChange(range.page + 1)}
          >
            {labels.next}
          </Button>
        </div>
      )}
    </nav>
  );
}
