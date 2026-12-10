import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { formatNumber } from "../utils/format";
import {
  DEFAULT_PNG_SCALE,
  exportPdf,
  exportPng,
  maxScale,
  measureDiagram,
  ORIENTATION_LABEL,
  PAPER_LABEL,
  PNG_SCALES,
} from "../utils/exportDiagram";
import type { Orientation, PaperSize, PdfOptions } from "../utils/exportDiagram";
import { Dialog, dialogStyles as styles } from "./Dialog";

export type ExportKind = "png" | "pdf";

interface ExportDialogProps {
  kind: ExportKind | null;
  code: string;
  title: string;
  onClose: () => void;
  /** 내보내기가 끝났을 때. 알릴 내용이 있으면 message */
  onDone: (message: string) => void;
}

type Size = { status: "loading" } | { status: "error" } | { status: "ok"; width: number; height: number };

const PAPERS = Object.keys(PAPER_LABEL) as PaperSize[];
const ORIENTATIONS = Object.keys(ORIENTATION_LABEL) as Orientation[];

function px(width: number, height: number, scale: number): string {
  return `${formatNumber(Math.ceil(width * scale))} × ${formatNumber(Math.ceil(height * scale))} px`;
}

/** PNG 배율 / PDF 용지를 고르고 내보낸다. 고른 값은 이 화면을 쓰는 동안 기억한다. */
export function ExportDialog({ kind, code, title, onClose, onDone }: ExportDialogProps) {
  const [scale, setScale] = useState<number>(DEFAULT_PNG_SCALE);
  const [pdf, setPdf] = useState<PdfOptions>({ paper: "fit", orientation: "auto" });
  const [size, setSize] = useState<Size>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 열 때마다 다이어그램 크기를 잰다 (배율별 결과 크기, 너무 큰 배율 표시용).
  useEffect(() => {
    if (!kind) return;
    setError("");
    setBusy(false);
    setSize({ status: "loading" });
    let alive = true;
    measureDiagram(code)
      .then((s) => alive && setSize({ status: "ok", ...s }))
      .catch(() => alive && setSize({ status: "error" }));
    return () => {
      alive = false;
    };
  }, [kind, code]);

  const limit = size.status === "ok" ? maxScale(size.width, size.height) : Infinity;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kind || busy || size.status !== "ok") return;
    setBusy(true);
    setError("");
    try {
      if (kind === "png") {
        const applied = await exportPng(code, title, scale);
        onDone(applied < scale ? `다이어그램이 커서 ${applied.toFixed(1)}배로 낮춰 저장했습니다.` : "");
      } else {
        await exportPdf(code, title, pdf);
        onDone("");
      }
    } catch {
      setError("내보내지 못했습니다. 문법 오류가 없는지 확인해 주세요.");
      setBusy(false);
    }
  };

  return (
    <Dialog open={kind !== null} title={kind === "pdf" ? "PDF 내보내기" : "PNG 내보내기"} onClose={busy ? () => undefined : onClose}>
      <form className={styles.form} onSubmit={(e) => void submit(e)}>
        {size.status === "loading" && <p className={`${styles.message} muted`}>다이어그램 크기를 계산하는 중입니다.</p>}
        {size.status === "error" && (
          <p className={styles.error} role="alert">
            다이어그램을 그리지 못했습니다. 문법 오류가 없는지 확인해 주세요.
          </p>
        )}

        {size.status === "ok" && kind === "png" && (
          <label className={styles.field}>
            <span>배율</span>
            <select value={scale} onChange={(e) => setScale(Number(e.target.value))}>
              {PNG_SCALES.map((s) => (
                <option key={s} value={s} disabled={s > limit}>
                  {`${s}배 · ${px(size.width, size.height, s)}${s > limit ? " (너무 큼)" : ""}`}
                </option>
              ))}
            </select>
          </label>
        )}

        {size.status === "ok" && kind === "pdf" && (
          <>
            <label className={styles.field}>
              <span>용지</span>
              <select value={pdf.paper} onChange={(e) => setPdf((p) => ({ ...p, paper: e.target.value as PaperSize }))}>
                {PAPERS.map((p) => (
                  <option key={p} value={p}>
                    {PAPER_LABEL[p]}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>방향</span>
              <select
                value={pdf.orientation}
                disabled={pdf.paper === "fit"}
                onChange={(e) => setPdf((p) => ({ ...p, orientation: e.target.value as Orientation }))}
              >
                {ORIENTATIONS.map((o) => (
                  <option key={o} value={o}>
                    {ORIENTATION_LABEL[o]}
                  </option>
                ))}
              </select>
            </label>
            <p className={`${styles.message} muted`}>
              {pdf.paper === "fit"
                ? `페이지를 다이어그램 크기(${px(size.width, size.height, 1)})에 맞춥니다.`
                : "여백 안에 비율을 유지해 맞춥니다. 용지보다 작은 다이어그램은 키우지 않습니다."}
            </p>
          </>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || size.status !== "ok"} autoFocus>
            {busy ? "내보내는 중" : "내보내기"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
