import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import type { ViewerController } from "@/features/pattern-viewer";
import { PatternSidePanel } from "./PatternSidePanel";

/**
 * Renders the side panel on the report tab with no drafted pattern.
 *
 * @param locale - The language.
 * @returns The HTML.
 */
function render(locale: "ar" | "en"): string {
  return renderWithIntl(
    <PatternSidePanel
      tab="report"
      onTab={() => undefined}
      scene={undefined}
      report={null}
      serverRefused={false}
      viewer={{} as ViewerController}
      selection={{ key: null, select: () => undefined }}
      options={{} as never}
      onOptions={() => undefined}
      preselectClientId={null}
      designId="d1"
      versionId={null}
      onChatApplied={() => undefined}
    />,
    locale,
  );
}

describe("PatternSidePanel", () => {
  it("sets the tab direction from the language, so the panel is right-aligned in Arabic", () => {
    expect(render("ar")).toContain('dir="rtl"');
    expect(render("en")).toContain('dir="ltr"');
  });
});
