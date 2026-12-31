import type { LoneScenePiece } from "@tafsila/engine/viewer";
import { squareDocument } from "@tafsila/test-fixtures";
import { ToastProvider } from "@tafsila/ui";
import type { AnchorHTMLAttributes, ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES, renderWithIntl } from "@/shared/i18n/testing";
import { clientApiError } from "@/shared/api";
import type { SaveProblem } from "../model/save-status";
import type { Sketch } from "../model/sketch";
import type { Selection } from "../model/types";
import type { DocumentStorage } from "../model/document-storage";
import { EditorMenuBar } from "./EditorMenuBar";
import { EditorStatusBar } from "./EditorStatusBar";
import { EditorToolbar } from "./EditorToolbar";
import { PieceBrowser } from "./PieceBrowser";
import { PropertiesPanel } from "./PropertiesPanel";
import { SaveBadge, SaveNotice } from "./SaveStatus";
import { VersionList } from "./VersionsSheet";

vi.mock("@/shared/i18n", () => ({
  DIRECTION: { ar: "rtl", en: "ltr" },
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

const en = MESSAGES.en.patternEditor;
const noop = (): void => undefined;
const drawing = {
  bboxMm: { widthMm: 260, heightMm: 345 },
  areaMm2: 60_000,
  edges: [{ id: "hem", lengthMm: 200 }],
} as unknown as LoneScenePiece;

/**
 * Renders in English inside the toast frame the page has.
 *
 * @param element - What to render.
 * @returns The HTML.
 */
const render = (element: ReactElement): string =>
  renderWithIntl(
    <ToastProvider closeLabel="Close" regionLabel="Notices" dir="ltr">
      {element}
    </ToastProvider>,
    "en",
  );

/**
 * The property panel with something chosen.
 *
 * @param selection - What is chosen.
 * @param sketch - What is drawn.
 * @returns The HTML.
 */
const panel = (selection: Selection | null, sketch: Sketch | null = null): string =>
  render(
    <PropertiesPanel {...{ selection, drawing, sketch }} doc={squareDocument} onAddPoint={noop} run={noop} />,
  );

describe("EditorToolbar", () => {
  const html = render(<EditorToolbar tool="nodes" setTool={noop} isSnapOn isGridOn={false} toggle={noop} />);

  it("presses the tool in use and names its key", () => {
    expect(html).toMatch(
      /aria-label="Edit nodes \(A\)"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*Edit nodes \(A\)/,
    );
  });

  it("keeps the coming tools focusable and says that they are coming", () => {
    expect(html).toContain('aria-label="Dart · Soon"');
    expect(html).not.toContain('disabled=""');
    expect(html.match(/aria-disabled="true"/g)!.length).toBeGreaterThan(5);
  });
});

describe("EditorMenuBar", () => {
  const history = { canUndo: false, canRedo: true, undo: noop, redo: noop };
  const bar = (isEdited: boolean): string =>
    render(
      <EditorMenuBar
        title="Dress · version 1"
        isEdited={isEdited}
        saveStatus="saved"
        versionCount={3}
        onVersions={noop}
        menus={[]}
        history={history}
        onLeave={noop}
        onExport={noop}
        theme="dark"
        onTheme={noop}
      />,
    );

  it("shows the badge only after a change by hand", () => {
    expect(bar(false)).not.toContain(en.editedByHand);
    expect(bar(true)).toContain(en.editedByHand);
  });

  it("shows how saving goes and how many versions there are", () => {
    expect(bar(true)).toContain(en.save.saved);
    expect(bar(true)).toContain("Versions (3)");
  });
});

describe("PieceBrowser", () => {
  it("lists the pieces with show and hide, and the measurements in cm", () => {
    const html = render(
      <PieceBrowser
        doc={squareDocument}
        variables={[{ field: "bust", mm: 920 }]}
        variablesRef={{ current: null }}
        selectedId="square"
        hidden={new Set(["square"])}
        onSelect={noop}
        onToggleHidden={noop}
        onReveal={noop}
        layers={null}
        onNewPiece={noop}
      />,
    );
    expect(html).toContain(`Show ${squareDocument.pieces[0]!.name.en}`);
    expect(html).toContain("92.0 cm");
  });
});

describe("PropertiesPanel", () => {
  it("asks for a piece when nothing is chosen", () => {
    expect(panel(null)).toContain(en.properties.empty);
  });

  it("shows the size, the length of the edge and its allowance in cm", () => {
    const html = panel({ pieceId: "square", edgeId: "hem" });
    expect(html).toContain("26.0 × 34.5 cm");
    expect(html).toContain("20.0 cm");
    expect(html).toMatch(
      /data-testid="edge-allowance"[^>]*value="3\.0"|value="3\.0"[^>]*data-testid="edge-allowance"/,
    );
  });

  it("gives a fold no allowance field", () => {
    const html = panel({ pieceId: "square", edgeId: "fold" });
    expect(html).toContain(en.properties.allowanceFold);
    expect(html).not.toContain("edge-allowance");
  });

  it("reads the place of a node on the board, not in its piece", () => {
    const doc = {
      ...squareDocument,
      pieces: [{ ...squareDocument.pieces[0]!, placement: { x: 1000, y: 0, rotationDeg: 0 } }],
    };
    const html = render(
      <PropertiesPanel
        doc={doc}
        selection={{ pieceId: "square", nodeId: "bottom-left" }}
        drawing={drawing}
        sketch={null}
        onAddPoint={noop}
        run={noop}
      />,
    );
    expect(html).toContain('value="100.0"');
    expect(html).toContain('value="30.0"');
    expect(html).toContain(en.properties.smoothOff);
  });
});

describe("EditorStatusBar", () => {
  it("counts the problems and says how saving goes", () => {
    const html = render(
      <EditorStatusBar
        doc={squareDocument}
        pieceId={undefined}
        problems={2}
        isEngineOther
        saveStatus="offline"
        onOpenProblems={noop}
      />,
    );
    expect(html).toContain("2 problems");
    expect(html).toContain(en.save.offline);
    expect(html).toContain(en.status.engineOther);
    expect(html).toContain(en.status.none);
  });
});

describe("SaveBadge", () => {
  it.each(["saved", "saving", "unsaved", "failed", "offline"] as const)("says %s", (status) => {
    expect(render(<SaveBadge status={status} />)).toContain(en.save[status]);
  });

  it("calls a drawing that was changed elsewhere unsaved; the question says the rest", () => {
    expect(render(<SaveBadge status="conflict" />)).toContain(en.save.unsaved);
  });
});

describe("SaveNotice", () => {
  const notice = (problem: SaveProblem | null, isConflict = false): string =>
    render(
      <SaveNotice
        problem={problem}
        isConflict={isConflict}
        onSave={noop}
        onDownload={noop}
        onSettle={noop}
      />,
    );

  it("is silent when all is well", () => {
    expect(notice(null)).not.toContain("editor-banner");
  });

  it("promises to try again only when that happens, and offers a copy both times", () => {
    expect(notice("retry")).toContain(en.save.retryText);
    const refused = notice(clientApiError("unknown"));
    expect(refused).not.toContain(en.save.retryText);
    expect(refused).toContain(en.save.keptText);
    for (const html of [notice("retry"), refused]) expect(html).toContain(en.save.download);
  });

  it("asks for a choice during a conflict", () => {
    expect(notice(null, true)).toContain(en.save.settle);
  });
});

describe("VersionList", () => {
  const list = (versions: Partial<DocumentStorage["versions"]>): string =>
    render(
      <VersionList
        storage={{
          versions: { data: undefined, error: null, isPending: false, refetch: noop, ...versions },
          isBusy: false,
          restoreVersion: noop,
          status: "saved",
        }}
        onDelete={noop}
      />,
    );

  it("shows the drawing as it is now above the versions, without actions", () => {
    const createdAt = "2026-12-15T07:40:00.000Z";
    const html = list({ data: [{ id: "a", versionNo: 1, kind: "start", createdAt }] });
    expect(html).toContain(en.versions.current);
    expect(html.match(/restore-document-version/g)).toHaveLength(1);
    expect(html).not.toContain("delete-document-version");
  });

  it("has loading, empty and error states", () => {
    expect(list({ isPending: true })).toContain("versions-loading");
    expect(list({ data: [] })).toContain(en.versions.empty);
    const failed = list({ error: new Error("x") });
    expect(failed).toContain(en.versions.loadError);
    expect(failed).toContain(en.versions.retry);
  });
});
