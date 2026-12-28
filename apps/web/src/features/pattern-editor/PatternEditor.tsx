"use client";
/** Prototype of the single editor (spike #541), laid out like the approved board `Editor.dc.html`: tools, steps, canvas, pieces, panel. */
import {
  createHistory,
  execute,
  homographyFrom,
  redo,
  undo,
  type EditorCommand,
  type EditorHistory,
  type Matrix3,
} from "@tafsila/pattern-document";
import type { Point } from "@tafsila/schemas";
import { Button, Input } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { createEditorClient, type EditorClient, type FinishedView } from "@/shared/pattern-editor";
import { Calibrator } from "./Calibrator";
import { cm, PieceCanvas, type Measurement } from "./PieceCanvas";
import { drawSamplePhoto, PHOTO, REFERENCES } from "./sample-photo";

type Mode = "calibrate" | "measure" | "draw";
const ICONS: Record<Mode, ReactNode> = {
  calibrate: <path d="M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2" />,
  measure: <path d="M4 8v8M20 8v8M4 12h16M7 10l-3 2 3 2M17 10l3 2-3 2" />,
  draw: <path d="M12 3 5 20l7-4 7 4z" />,
};
const KEYS: Record<string, Mode> = { KeyC: "calibrate", KeyM: "measure", KeyP: "draw" };
const START_CORNERS: Point[] = [
  { x: 300, y: 250 },
  { x: 900, y: 250 },
  { x: 900, y: 900 },
  { x: 300, y: 900 },
];

function Row({ label, children }: Readonly<{ label: ReactNode; children: ReactNode }>): ReactElement {
  return (
    <div className="flex min-h-11 items-center justify-between gap-2 rounded-md bg-background px-3 py-2 text-sm">
      <span className="min-w-0 flex-1">{label}</span>
      <span className="font-semibold">{children}</span>
    </div>
  );
}

export function PatternEditor(): ReactElement {
  const t = useTranslations("patternEditorSpike");
  const locale = useLocale() as "ar" | "en";
  const [client, setClient] = useState<EditorClient | null>(null);
  const [history, setHistory] = useState<EditorHistory | null>(null);
  const [pieceId, setPieceId] = useState("");
  const [mode, setMode] = useState<Mode>("draw");
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<FinishedView | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [corners, setCorners] = useState<Point[]>(START_CORNERS);
  const [real, setReal] = useState({ width: 60, height: 50 });
  const [matrix, setMatrix] = useState<Matrix3 | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [showPiece, setShowPiece] = useState(true);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [pending, setPending] = useState<Point[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const c = createEditorClient();
    setClient(c);
    void c.openSample().then((doc) => {
      setHistory(createHistory(doc));
      setPieceId(doc.pieces.find((p) => p.id === "bodice-front")?.id ?? doc.pieces[0]!.id);
    });
    return () => c.dispose();
  }, []);
  const step = useCallback(
    (change: (h: EditorHistory) => EditorHistory) => setHistory((h) => (h ? change(h) : h)),
    [],
  );
  const run = useCallback((command: EditorCommand) => step((h) => execute(h, command)), [step]);
  useEffect(() => {
    // `code`, not `key`: the letters differ on an Arabic keyboard.
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement) return;
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        step(e.shiftKey ? redo : undo);
      } else if (!e.ctrlKey && !e.metaKey && KEYS[e.code]) setMode(KEYS[e.code]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);
  const doc = history?.present;
  const piece = doc?.pieces.find((p) => p.id === pieceId);
  const node = piece?.nodes.find((n) => n.id === selected);
  const edges = useMemo(() => piece?.edges ?? [], [piece]);
  if (!client || !history || !doc || !piece) return <p className="p-6">{t("loading")}</p>;

  const calibrate = (): void => {
    const w = real.width * 10;
    const h = real.height * 10;
    const mm = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
    const m = homographyFrom(corners.map((px, i) => ({ px, mm: mm[i]! })));
    setMatrix(m);
    setMessage(m ? "" : t("badCorners"));
    if (m) {
      setMeasurements([]);
      setShowPiece(false);
      setMode("measure");
    }
  };
  const addPoint = (p: Point): void => {
    const next = [...pending, p];
    if (next.length < 2) return setPending(next);
    setPending([]);
    setMeasurements([
      ...measurements,
      { id: Date.now(), points: next, mm: Math.hypot(next[1]!.x - next[0]!.x, next[1]!.y - next[0]!.y) },
    ]);
  };
  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = PHOTO.width;
    canvas.height = PHOTO.height;
    const k = Math.min(PHOTO.width / bitmap.width, PHOTO.height / bitmap.height);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, bitmap.width * k, bitmap.height * k);
    setPhoto(canvas.toDataURL("image/jpeg", 0.9));
    setMatrix(null);
  };
  const save = async (): Promise<void> => {
    setMessage(t("exporting"));
    const out = await client.exportPdf(doc);
    setMessage([t("exported", { pages: out.pages }), ...out.problems.map((p) => p[locale])].join(" · "));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([out.bytes], { type: "application/pdf" }));
    a.download = "pattern.pdf";
    a.click();
  };
  const steps: Mode[] = ["calibrate", "measure", "draw"];
  const allowance = (edgeId: string): number | undefined =>
    edges.find((e) => e.id === edgeId)?.seamAllowanceMm;
  return (
    <div data-brand="workshop" data-testid="editor" className="fixed inset-0 z-overlay flex flex-col">
      <header className="flex min-h-15 flex-wrap items-center gap-2 bg-surface px-4 shadow-card">
        <strong className="text-base">{piece.name[locale]}</strong>
        <span className="flex-1" />
        <Button
          variant="text"
          data-testid="undo"
          disabled={history.past.length === 0}
          onClick={() => step(undo)}
        >
          {t("undo")}
        </Button>
        <Button
          variant="text"
          data-testid="redo"
          disabled={history.future.length === 0}
          onClick={() => step(redo)}
        >
          {t("redo")}
        </Button>
        <Button data-testid="export" onClick={() => void save()}>
          {t("export")}
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <aside aria-label={t("tools")} className="flex gap-2 bg-text p-2 lg:w-17 lg:flex-col lg:items-center">
          {steps.map((m) => (
            <button
              key={m}
              type="button"
              data-testid={`tool-${m}`}
              title={t(`tool.${m}`)}
              aria-label={t(`tool.${m}`)}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`flex size-12 items-center justify-center rounded-md text-surface ${mode === m ? "bg-primary" : "hover:bg-primary-hover"}`}
            >
              <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2" aria-hidden>
                {ICONS[m]}
              </svg>
            </button>
          ))}
        </aside>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-3">
          <ol className="flex flex-wrap gap-4 text-sm font-semibold">
            {steps.map((m, i) => (
              <li
                key={m}
                className={mode === m ? "text-primary" : "text-muted"}
                aria-current={mode === m ? "step" : undefined}
              >
                {i + 1}. {t(`step.${m}`)}
              </li>
            ))}
            <li className="text-muted">{t("grid")}</li>
          </ol>
          {mode === "calibrate" && photo ? (
            <Calibrator src={photo} corners={corners} onChange={setCorners} />
          ) : (
            <PieceCanvas
              key={`${piece.id}-${matrix ? "photo" : "plain"}`}
              doc={doc}
              piece={piece}
              client={client}
              mode={mode === "draw" ? "draw" : "measure"}
              selected={selected}
              onSelect={setSelected}
              onCommand={run}
              onView={setView}
              photo={photo && matrix ? { src: photo, matrix, opacity } : null}
              showPiece={showPiece || mode === "draw"}
              measurements={measurements}
              pending={pending}
              onPoint={addPoint}
            />
          )}
          <div className="flex gap-1 overflow-x-auto" role="group" aria-label={t("pieces")}>
            {doc.pieces.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === pieceId}
                onClick={() => {
                  setPieceId(p.id);
                  setSelected(null);
                }}
                className={`min-h-11 shrink-0 rounded-md px-3 text-sm font-semibold ${p.id === pieceId ? "bg-primary text-on-primary" : "bg-surface text-muted"}`}
              >
                {p.name[locale]}
              </button>
            ))}
          </div>
          <p role="status" data-testid="message" className="min-h-6 text-sm text-warning">
            {message}
          </p>
        </main>
        <aside
          aria-label={t("panel")}
          className="flex flex-col gap-3 overflow-y-auto bg-surface p-4 shadow-card max-lg:max-h-64 lg:w-80"
        >
          <h2 className="text-lg font-semibold">{t(`step.${mode}`)}</h2>
          {mode === "calibrate" ? (
            <>
              <Button
                variant="secondary"
                data-testid="sample-photo"
                onClick={() => {
                  setPhoto(drawSamplePhoto());
                  setMatrix(null);
                }}
              >
                {t("samplePhoto")}
              </Button>
              <input
                type="file"
                accept="image/*"
                aria-label={t("upload")}
                onChange={(e) => void upload(e.target.files?.[0])}
                className="text-sm"
              />
              <p className="text-sm text-muted">{t("calibrateHint")}</p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() =>
                    setReal({ width: REFERENCES.a4.width / 10, height: REFERENCES.a4.height / 10 })
                  }
                >
                  {t("a4")}
                </Button>
                <Button variant="secondary" onClick={() => setReal({ width: 60, height: 50 })}>
                  {t("around")}
                </Button>
              </div>
              {(["width", "height"] as const).map((side) => (
                <label key={side} className="flex flex-col gap-1 text-sm font-semibold">
                  {t(side)}
                  <Input
                    type="number"
                    min={1}
                    data-testid={`real-${side}`}
                    value={real[side]}
                    onChange={(e) => setReal({ ...real, [side]: Number(e.target.value) })}
                  />
                </label>
              ))}
              <Button data-testid="fix-scale" disabled={!photo} onClick={calibrate}>
                {t("fixScale")}
              </Button>
            </>
          ) : null}
          {mode === "measure" ? (
            <>
              <p className="text-sm text-muted">{t("measureHint")}</p>
              <div className="flex flex-col gap-2" data-testid="measurements">
                {measurements.map((m, i) => (
                  <Row key={m.id} label={t("measurement", { n: i + 1 })}>
                    <span data-mm={m.mm}>{t("cm", { value: cm(m.mm) })}</span>
                  </Row>
                ))}
              </div>
              <Button variant="secondary" onClick={() => setMeasurements([])}>
                {t("clear")}
              </Button>
            </>
          ) : null}
          {mode === "draw" ? (
            <>
              {node ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {(["x", "y"] as const).map((axis) => (
                      <label key={axis} className="flex flex-col gap-1 text-sm font-semibold">
                        {t(axis)}
                        <Input
                          type="number"
                          step={0.1}
                          data-testid={`node-${axis}`}
                          value={cm(node.at[axis])}
                          onChange={(e) => {
                            const mm = Number(e.target.value) * 10;
                            if (Number.isFinite(mm))
                              run({
                                type: "move-node",
                                payload: { pieceId, nodeId: node.id, to: { ...node.at, [axis]: mm } },
                              });
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["corner", "smooth", "symmetric"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={node.type === k}
                        onClick={() =>
                          run({ type: "set-node-type", payload: { pieceId, nodeId: node.id, nodeType: k } })
                        }
                        className={`min-h-11 rounded-md px-3 text-sm font-semibold ${node.type === k ? "bg-primary text-on-primary" : "bg-primary-soft text-primary-hover"}`}
                      >
                        {t(`type.${k}`)}
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    data-testid="add-node"
                    onClick={() =>
                      run({
                        type: "insert-node",
                        payload: { pieceId, afterNodeId: node.id, t: 0.5, newId: crypto.randomUUID() },
                      })
                    }
                  >
                    {t("addNode")}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted">{t("drawHint")}</p>
              )}
              <h3 className="font-semibold">{t("allowance")}</h3>
              {edges.map((e) => (
                <Row
                  key={e.id}
                  label={
                    <>
                      {t(`edge.${e.kind ?? "other"}`)} · {t("cm", { value: cm(view?.edgeMm[e.id] ?? 0) })}
                    </>
                  }
                >
                  {e.kind === "fold" ? (
                    "—"
                  ) : (
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      style={{ width: "5.5rem" }}
                      aria-label={`${t("allowance")} ${e.id}`}
                      data-testid={`allowance-${e.id}`}
                      value={(allowance(e.id) ?? 0) / 10}
                      onChange={(ev) =>
                        run({
                          type: "set-edge-allowance",
                          payload: { pieceId, edgeId: e.id, mm: Math.max(0, Number(ev.target.value) * 10) },
                        })
                      }
                    />
                  )}
                </Row>
              ))}
              {view?.cutLine === "failed" ? <p className="text-sm text-danger">{t("noCutLine")}</p> : null}
              <p
                className="text-xs text-muted"
                data-testid="cut-method"
                data-method={view?.cutLine}
                data-ms={view?.ms}
              >
                {t("worker", { ms: (view?.ms ?? 0).toFixed(1) })}
              </p>
            </>
          ) : null}
          <h3 className="border-t border-line pt-3 font-semibold">{t("layers")}</h3>
          {photo ? (
            <label className="flex flex-col gap-1 text-sm">
              {t("photoLayer")}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </label>
          ) : null}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={showPiece} onChange={(e) => setShowPiece(e.target.checked)} />
            {t("pieceLayer")}
          </label>
        </aside>
      </div>
    </div>
  );
}
