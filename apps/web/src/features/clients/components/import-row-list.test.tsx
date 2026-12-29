import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import type { ImportLine } from "../model/client-import";
import { ImportRowList } from "./ImportRowList";

const noop = (): void => undefined;
const LINES: ImportLine[] = [
  { index: 0, row: { name: "منى", phone: "01012345678" }, status: "new", phone: "+201012345678" },
  { index: 1, row: { name: "هبة", phone: "01112345678" }, status: "phone_taken", phone: "+201112345678" },
  { index: 2, row: { name: "سلمى", phone: "123" }, status: "invalid_phone", phone: null },
];

describe("ImportRowList", () => {
  it("shows the number formatted, and greys rows that cannot be added with the reason", () => {
    const html = renderWithIntl(<ImportRowList lines={LINES} selected={new Set([0])} onSelect={noop} />);
    expect(html).toContain("010 1234 5678");
    expect(html).toContain("موجودة بالفعل");
    expect(html).toContain("رقم غير صحيح");
    expect(html.match(/data-disabled/g)?.length).toBe(4);
  });

  it("is a table with a selection column: one named checkbox per row and a header one, in both forms", () => {
    const html = renderWithIntl(<ImportRowList lines={LINES} selected={new Set([0])} onSelect={noop} />);
    expect(html).toContain("<table");
    expect(html).toContain('aria-label="تحديد منى"');
    expect(html).toContain('aria-label="تحديد كل الصفوف الجديدة"');
  });
});
