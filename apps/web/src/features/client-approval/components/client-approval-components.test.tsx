import type { ApprovalSnapshot } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { ClientApprovalScreen } from "../ClientApprovalScreen";
import { NoteForm } from "./NoteForm";
import { SpecRows } from "./SpecRows";

const SNAPSHOT: ApprovalSnapshot = {
  title: "فستان سهرة",
  garmentType: null,
  fabricNote: "ساتان أسود",
  liningNote: null,
  measurementsOn: "2027-01-05",
  pricePiastres: 250000,
  depositPiastres: 0,
  dueDate: "2027-02-01",
};

describe("SpecRows", () => {
  it("shows the rows that have a value and leaves out empty ones", () => {
    const html = renderWithIntl(<SpecRows snapshot={SNAPSHOT} />);
    expect(html).toContain("فستان سهرة");
    expect(html).toContain("ساتان أسود");
    expect(html).not.toContain("البطانة");
    expect(html).not.toContain("العربون");
  });

  it("shows the deposit row in English when there is one", () => {
    const html = renderWithIntl(<SpecRows snapshot={{ ...SNAPSHOT, depositPiastres: 100000 }} />, "en");
    expect(html).toContain("Deposit");
    expect(html).toContain("1,000 EGP");
  });
});

describe("NoteForm", () => {
  it("limits the note to 500 characters and starts with the send button off", () => {
    const html = renderWithIntl(<NoteForm onSend={() => undefined} pending={false} failed={false} />);
    expect(html).toContain('maxLength="500"');
    expect(html).toMatch(/<button[^>]*disabled/);
  });

  it("shows the failure under the field", () => {
    const html = renderWithIntl(<NoteForm onSend={() => undefined} pending={false} failed />, "en");
    expect(html).toContain("We could not send the note");
  });
});

describe("ClientApprovalScreen", () => {
  it("shows 'link no longer valid' for a text that cannot be a token, without calling the API", () => {
    const html = renderWithIntl(<ClientApprovalScreen token="nope" />, "en");
    expect(html).toContain("This link no longer works");
  });
});
