import type { ReportData } from "@tafsila/schemas";
import { buildStatement, incomeReport, measurementCardReport, statementReport } from "@tafsila/test-fixtures";
import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { PreviousReports } from "./PreviousReports";
import { ReportActions } from "./ReportActions";
import { ReportForm, type ReportFormProps } from "./ReportForm";
import { ReportSheet } from "./ReportSheet";
import { ReportsPreview } from "../ReportsPreview";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

/**
 * Renders a sheet in English.
 *
 * @param report - The report.
 * @param number - Its number, or null for a preview.
 * @returns The HTML.
 */
function sheet(report: ReportData, number: string | null = "2026/001"): string {
  return renderWithIntl(
    <ReportSheet report={report} number={number} issuedOn={number ? "2026-11-14" : null} />,
    "en",
  );
}

describe("ReportSheet", () => {
  it("draws the statement: header, number, client box with the three totals, both tables, footer line", () => {
    const html = sheet(statementReport);
    expect(html).toContain("Atelier Marna");
    expect(html).toContain("Client statement");
    expect(html).toContain("No. 2026/001");
    expect(html).toContain("Salma Abdelrahman");
    for (const total of ["price", "paid", "remaining"]) expect(html).toContain(`data-total="${total}"`);
    expect(html).toContain("EGP 3,000");
    expect(html).toContain('data-testid="report-orders"');
    expect(html).toContain('data-testid="report-payments"');
    expect(html).toContain("Issued from Tafsila");
    expect(html).toContain("Deposit");
  });

  it("a preview has no number", () => {
    const html = sheet(statementReport, null);
    expect(html).not.toContain('data-testid="report-number"');
    expect(html).toContain("Preview, not issued yet");
  });

  it("leaves a table out when its part is switched off (the API sends null)", () => {
    const html = sheet({
      ...statementReport,
      orders: null,
      include: { ...statementReport.include, orders: false },
    });
    expect(html).not.toContain('data-testid="report-orders"');
    expect(html).toContain('data-testid="report-payments"');
  });

  it("says so when a period has no orders or payments", () => {
    const html = sheet({ ...statementReport, orders: [], payments: [] });
    expect(html).toContain("No orders in this period.");
    expect(html).toContain("No payments in this period.");
  });

  it("keeps a 60-row statement whole, with one heading row per table", () => {
    const html = sheet(buildStatement(60));
    expect(html.match(/<tr[ >]/g)).toHaveLength(122);
    expect(html.match(/<thead[ >]/g)).toHaveLength(2);
  });

  it("draws the measurement card in centimetres, with the client's notes", () => {
    const html = sheet(measurementCardReport);
    expect(html).toContain("Wedding fitting");
    expect(html).toContain("Bust");
    expect(html).toContain("92 cm");
    expect(html).toContain("Prefers loose sleeves");
  });

  it("says so when the client has no saved set", () => {
    expect(sheet({ ...measurementCardReport, set: null })).toContain('data-testid="report-card-empty"');
  });

  it("draws the income by method and by month, and the collected total", () => {
    const html = sheet(incomeReport);
    expect(html).toContain('data-total="collected"');
    expect(html).toContain("Cash");
    expect(html).toContain("60%");
    expect(html).toContain('data-testid="report-by-month"');
  });

  it("draws in Arabic with the Arabic title", () => {
    const html = renderWithIntl(
      <ReportSheet report={statementReport} number="2026/001" issuedOn="2026-11-14" />,
      "ar",
    );
    expect(html).toContain("كشف حساب عميلة");
    expect(html).toContain("صدر من تفصيلة");
  });
});

/** Props of a valid statement form. */
const FORM: ReportFormProps = {
  kind: "client_statement",
  clients: [{ value: "c1", label: "Salma" }],
  clientId: "c1",
  from: "2026-01-01",
  to: "2026-11-14",
  preset: "thisYear",
  presetBusy: false,
  capped: false,
  problem: null,
  include: { orders: true, payments: true, totals: true, notes: true },
  dir: "ltr",
  onClient: vi.fn(),
  onDay: vi.fn(),
  onPreset: vi.fn(),
  onInclude: vi.fn(),
};

describe("ReportForm", () => {
  it("a client report asks for the client; the income report does not", () => {
    expect(renderWithIntl(<ReportForm {...FORM} clientId="" />, "en")).toContain("Choose a client");
    expect(renderWithIntl(<ReportForm {...FORM} kind="workshop_income" clientId="" />, "en")).not.toContain(
      "Choose a client",
    );
  });

  it("offers only the switches of the kind", () => {
    const statement = renderWithIntl(<ReportForm {...FORM} />, "en");
    const income = renderWithIntl(<ReportForm {...FORM} kind="workshop_income" clientId="" />, "en");
    expect(statement.match(/data-include=/g)).toHaveLength(4);
    expect(income.match(/data-include=/g)).toHaveLength(2);
    expect(income).not.toContain('data-include="orders"');
  });

  it("marks the active preset and says when the period was shortened", () => {
    const html = renderWithIntl(<ReportForm {...FORM} preset="sinceFirstOrder" capped />, "en");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Shortened to the last 366 days");
  });

  it("shows the period problem under the day it is about", () => {
    expect(renderWithIntl(<ReportForm {...FORM} problem="tooLong" />, "en")).toContain(
      "A report covers at most 366 days.",
    );
  });
});

describe("ReportActions", () => {
  it("disables both buttons for an invalid form, and both while issuing", () => {
    const off = renderWithIntl(
      <ReportActions
        ready={false}
        issuing={false}
        onWhatsApp={vi.fn()}
        onPrint={vi.fn()}
      />,
      "en",
    );
    expect(off.match(/disabled=""/g)).toHaveLength(2);
    const busy = renderWithIntl(
      <ReportActions ready issuing onWhatsApp={vi.fn()} onPrint={vi.fn()} />,
      "en",
    );
    expect(busy.match(/disabled=""/g)).toHaveLength(2);
  });
});

describe("PreviousReports", () => {
  it("lists reports with their numbers and a link to the print page", () => {
    const html = renderWithIntl(
      <PreviousReports
        items={[
          {
            id: "00000000-0000-4000-8000-0000000000f1",
            number: "2026/002",
            kind: "client_statement",
            client: { id: "c1", name: "Salma" },
            from: "2026-01-01",
            to: "2026-11-14",
            sentVia: "whatsapp",
            createdAt: "2026-11-14T10:00:00.000Z",
          },
        ]}
      />,
      "en",
    );
    expect(html).toContain("2026/002");
    expect(html).toContain("Client statement · Salma");
    expect(html).toContain("Sent on WhatsApp");
    expect(html).toContain('href="/reports/00000000-0000-4000-8000-0000000000f1/print"');
  });

  it("says nothing was issued yet", () => {
    expect(renderWithIntl(<PreviousReports items={[]} />, "en")).toContain("Nothing issued yet");
  });
});

describe("ReportsPreview", () => {
  it("draws an empty page with a hint while the form is not valid", () => {
    const html = renderWithIntl(
      <ReportsPreview report={undefined} isPending={false} error={null} onRetry={vi.fn()} requested={false} onForbidden={vi.fn()} />,
      "en",
    );
    expect(html).toContain('data-testid="report-placeholder"');
    expect(html).toContain("Choose a client and a period");
  });
});
