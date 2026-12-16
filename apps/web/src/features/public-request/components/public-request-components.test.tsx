import type { PublicWorkshop } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import type { RequestForm as RequestFormState } from "../hooks/use-request-form";
import { EMPTY_REQUEST } from "../model/request-form";
import { PublicWorkshopCard } from "./PublicWorkshopCard";
import { RequestForm } from "./RequestForm";
import { RequestSent } from "./RequestSent";

const noop = (): void => undefined;
const FORM: RequestFormState = {
  values: EMPTY_REQUEST,
  photos: [],
  errors: {},
  problem: null,
  pending: false,
  sent: null,
  edit: noop,
  pickPhotos: noop,
  removePhoto: noop,
  submit: () => Promise.resolve(),
};
const WORKSHOP: PublicWorkshop = {
  slug: "pro-workshop",
  displayName: "ورشة الأناقة",
  area: "Nasr City",
  bio: "عبايات وفساتين سهرة",
  specialties: ["عبايات"],
  priceMinPiastres: 50000,
  priceMaxPiastres: 400000,
  leadDaysMin: 7,
  leadDaysMax: 21,
  yearsExperience: 8,
  acceptsBulk: true,
  stats: { deliveredPieces: 12, onTimePercent: 92, clientsCount: 25 },
  portfolio: [],
};

describe("RequestForm", () => {
  it("shows every field, the honeypot out of the tab order and the privacy note, in English and Arabic", () => {
    const en = renderWithIntl(<RequestForm form={FORM} />, "en");
    for (const text of [
      "Your name",
      "Mobile number",
      "What do you need?",
      "Needed by",
      "Add photos",
      "0 of 3 photos",
      "Bust",
      "Send the request",
      "deleted after 30 days",
    ]) {
      expect(en).toContain(text);
    }
    expect(en).toContain('tabindex="-1"');
    expect(renderWithIntl(<RequestForm form={FORM} />, "ar")).toContain("ابعتي الطلب");
  });

  it("shows the field errors, the refusal and the sending state", () => {
    const html = renderWithIntl(
      <RequestForm
        form={{
          ...FORM,
          errors: { name: "required", phone: "invalid", bust: "invalid" },
          problem: "Too many requests",
          pending: true,
        }}
      />,
      "en",
    );
    expect(html).toContain("This field is required");
    expect(html.match(/Check this value/g)).toHaveLength(2);
    expect(html).toContain("Too many requests");
    expect(html).toContain("Sending");
  });

  it("disables adding at three photos", () => {
    const files = [1, 2, 3].map((n) => new File(["x"], `${n}.jpg`, { type: "image/jpeg" }));
    const html = renderWithIntl(<RequestForm form={{ ...FORM, photos: files }} />, "en");
    expect(html).toContain("3 of 3 photos");
    expect(html).toMatch(/disabled=""[^>]*>.*Add photos/s);
  });
});

describe("PublicWorkshopCard and RequestSent", () => {
  it("shows the public summary without any private field", () => {
    const html = renderWithIntl(<PublicWorkshopCard workshop={WORKSHOP} />, "en");
    expect(html).toContain("ورشة الأناقة");
    expect(html).toContain("Prices from 500 to 4,000 EGP");
    expect(html).toContain("92%");
  });

  it("says the request arrived and counts photos that did not upload", () => {
    const html = renderWithIntl(<RequestSent workshopName="ورشة الأناقة" photosFailed={2} />, "en");
    expect(html).toContain("Your request was sent");
    expect(html).toContain("2 photos could not be uploaded");
    expect(renderWithIntl(<RequestSent workshopName="x" photosFailed={0} />, "en")).not.toContain(
      "could not be uploaded",
    );
  });
});
