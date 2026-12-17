import type { CorrectionHint } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { AffectedPieces } from "./AffectedPieces";
import { FitMarks } from "./FitMarks";
import { FitPhotos } from "./FitPhotos";
import { FitRows } from "./FitRows";
import { HintCard } from "./HintCard";

const NOOP = vi.fn();
const ROWS = [
  { key: "waist", deltaMm: -20, note: "tight" },
  { key: "armLength", deltaMm: 15, note: "" },
] as const;
const HINT: CorrectionHint = {
  measurementKey: "waist",
  direction: "smaller",
  deltasMm: [-20, -15, -20],
  currentMm: 740,
  suggestedMm: 720,
};

describe("FitRows", () => {
  it("shows signed centimetres, the old value and the step buttons", () => {
    const html = renderWithIntl(
      <FitRows rows={ROWS} baseMm={{ waist: 740 }} onStep={NOOP} onNote={NOOP} onAdd={NOOP} />,
      "en",
    );
    expect(html).toContain("\u22122.0");
    expect(html).toContain("+1.5");
    expect(html).toContain("was 74.0 cm");
    expect(html).toContain('aria-label="Take Waist in by 0.5 cm"');
    expect(html).toContain('value="tight"');
  });

  it("shows the empty line and the picker with no rows", () => {
    const html = renderWithIntl(
      <FitRows rows={[]} baseMm={{}} onStep={NOOP} onNote={NOOP} onAdd={NOOP} />,
      "ar",
    );
    expect(html).toContain("لا توجد تعديلات بعد");
    expect(html).toContain("تعديل آخر");
  });
});

describe("FitMarks", () => {
  it("numbers only the rows that change something", () => {
    const html = renderWithIntl(<FitMarks rows={[{ key: "bust", deltaMm: 0, note: "" }, ...ROWS]} />, "en");
    expect(html).toContain("Waist");
    expect(html).not.toContain("Bust");
  });
});

describe("HintCard", () => {
  it("offers the suggested value in cm", () => {
    const html = renderWithIntl(
      <HintCard hint={HINT} clientName="Nora" pending={false} onAccept={NOOP} onDismiss={NOOP} />,
      "en",
    );
    expect(html).toContain("Update her permanent measurement → 72.0 cm");
    expect(html).toContain("Waist was taken in at each of Nora");
  });

  it("disables accepting when she has no stored measurement", () => {
    const html = renderWithIntl(
      <HintCard
        hint={{ ...HINT, suggestedMm: null, currentMm: null }}
        clientName="Nora"
        pending={false}
        onAccept={NOOP}
        onDismiss={NOOP}
      />,
      "en",
    );
    expect(html).toContain("disabled");
  });
});

describe("AffectedPieces", () => {
  it("lists the changed pieces in the page language and names the versions", () => {
    const preview = {
      nextVersionNo: 4,
      status: "pass" as const,
      changedPieces: [{ id: "sleeve", name: { ar: "الكم", en: "Sleeve" } }],
    };
    expect(
      renderWithIntl(<AffectedPieces preview={preview} currentVersionNo={3} stale={false} />, "ar"),
    ).toContain("الكم");
    const en = renderWithIntl(<AffectedPieces preview={preview} currentVersionNo={3} stale={false} />, "en");
    expect(en).toContain("Sleeve");
    expect(en).toContain("Version 3 stays as it is. The corrections are saved as version 4.");
  });

  it("warns when the engine would refuse the result", () => {
    const html = renderWithIntl(
      <AffectedPieces
        preview={{ nextVersionNo: 4, status: "invalid", changedPieces: [] }}
        currentVersionNo={3}
        stale={false}
      />,
      "en",
    );
    expect(html).toContain('role="alert"');
  });

  it("asks for a correction when there is no preview", () => {
    expect(
      renderWithIntl(<AffectedPieces preview={null} currentVersionNo={null} stale={false} />, "en"),
    ).toContain("Add a correction");
  });
});

describe("FitPhotos", () => {
  it("shows the picture with a remove button, and an add button for the empty place", () => {
    const html = renderWithIntl(
      <FitPhotos
        urls={{ front: "https://example.test/front.jpg" }}
        busy={false}
        onAdd={NOOP}
        onRemove={NOOP}
      />,
      "en",
    );
    expect(html).toContain('data-testid="fit-photo-front"');
    expect(html).toContain('aria-label="Remove the Front photo"');
    expect(html).toContain('aria-label="Add the Back photo"');
  });
});
