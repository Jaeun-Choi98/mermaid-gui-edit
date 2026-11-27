import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { DiagramType } from "../types/diagram";
import type { Selection } from "../types/selection";
import { loadMermaid } from "../utils/mermaid";
import { addHitAreas, findElements, resolveTarget } from "../utils/svgTarget";
import styles from "./MermaidPreview.module.css";

const DEBOUNCE_MS = 300;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ok"; svg: string }
  | { status: "error"; message: string; lastSvg: string | null };

interface MermaidPreviewProps {
  code: string;
  type: DiagramType;
  selection: Selection | null;
  /** 연결하기 중일 때 시작 요소 */
  connectSource: Selection | null;
  /** 미리보기를 클릭했을 때. 빈 곳이면 null */
  onPick: (sel: Selection | null) => void;
}

function clampZoom(z: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

export function MermaidPreview({ code, type, selection, connectSource, onPick }: MermaidPreviewProps) {
  const renderId = `m${useId().replace(/[^A-Za-z0-9]/g, "")}`;
  const [state, setState] = useState<State>({ status: "loading" });
  const lastSvgRef = useRef<string | null>(null);
  const seqRef = useRef(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgHostRef = useRef<HTMLDivElement>(null);
  /** 그린 SVG 를 만들 때 쓴 코드. 클릭 위치를 코드와 맞출 때 쓴다 */
  const [renderedCode, setRenderedCode] = useState("");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!code.trim()) {
      setState({ status: "empty" });
      return;
    }
    const seq = ++seqRef.current;
    const timer = window.setTimeout(async () => {
      try {
        const mermaid = await loadMermaid();
        const { svg } = await mermaid.render(`${renderId}-${seq}`, code);
        if (seq !== seqRef.current) return;
        lastSvgRef.current = svg;
        setRenderedCode(code);
        setState({ status: "ok", svg });
      } catch (err) {
        if (seq !== seqRef.current) return;
        const message = err instanceof Error ? err.message : String(err);
        setState({ status: "error", message, lastSvg: lastSvgRef.current });
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [code, renderId]);

  const svgMarkup = state.status === "ok" ? state.svg : state.status === "error" ? state.lastSvg : null;
  // 오류 상태에서 보여주는 이전 그림은 지금 코드와 맞지 않으므로 선택하지 못하게 한다.
  const interactive = state.status === "ok";

  const getSvg = () => svgHostRef.current?.querySelector("svg") ?? null;

  // 새 SVG: 클릭 영역 추가
  useLayoutEffect(() => {
    const svg = getSvg();
    if (svg && interactive) addHitAreas(type, svg);
  }, [svgMarkup, interactive, type]);

  // 확대/축소: viewBox 크기 × 배율로 크기를 정한다.
  useLayoutEffect(() => {
    const svg = getSvg();
    if (!svg) return;
    const vb = svg.viewBox.baseVal;
    if (!vb || !vb.width) return;
    svg.style.maxWidth = "none";
    svg.setAttribute("width", String(vb.width * zoom));
    svg.setAttribute("height", String(vb.height * zoom));
  }, [svgMarkup, zoom]);

  // 선택 표시
  useLayoutEffect(() => {
    const svg = getSvg();
    if (!svg) return;
    svg.querySelectorAll(".is-selected, .is-source").forEach((el) => el.classList.remove("is-selected", "is-source"));
    if (!interactive) return;
    if (selection) findElements(type, renderedCode, svg, selection).forEach((el) => el.classList.add("is-selected"));
    if (connectSource) findElements(type, renderedCode, svg, connectSource).forEach((el) => el.classList.add("is-source"));
  }, [svgMarkup, selection, connectSource, interactive, type, renderedCode]);

  // Ctrl/⌘ + 휠로 확대/축소
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => clampZoom(e.deltaY < 0 ? z * 1.1 : z / 1.1));
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [state.status]);

  const fit = () => {
    const svg = getSvg();
    const vp = viewportRef.current;
    if (!svg || !vp) return;
    const vb = svg.viewBox.baseVal;
    if (!vb?.width) return;
    const pad = 32;
    setZoom(clampZoom(Math.min((vp.clientWidth - pad) / vb.width, (vp.clientHeight - pad) / vb.height)));
  };

  const onClick = (e: React.MouseEvent) => {
    const svg = getSvg();
    if (!svg || !interactive || !(e.target instanceof Element)) return;
    onPick(svg.contains(e.target) ? resolveTarget(type, renderedCode, svg, e.target) : null);
  };

  if (state.status === "loading") {
    return <div className={styles.placeholder}>미리보기를 불러오는 중입니다.</div>;
  }
  if (state.status === "empty") {
    return <div className={styles.placeholder}>코드를 입력하면 미리보기가 표시됩니다.</div>;
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.zoomBar} role="group" aria-label="확대/축소">
        <button type="button" className="btn" aria-label="축소" title="축소" onClick={() => setZoom((z) => clampZoom(z / ZOOM_STEP))} disabled={zoom <= MIN_ZOOM}>
          −
        </button>
        <button type="button" className={`btn ${styles.zoomValue}`} title="100%로 보기" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className="btn" aria-label="확대" title="확대" onClick={() => setZoom((z) => clampZoom(z * ZOOM_STEP))} disabled={zoom >= MAX_ZOOM}>
          +
        </button>
        <button type="button" className="btn" onClick={fit}>
          맞춤
        </button>
        <span className={styles.zoomHint}>Ctrl/⌘ + 휠로 확대/축소</span>
      </div>

      {state.status === "error" && (
        <div className={styles.error} role="alert">
          <div className={styles.errorTitle}>문법 오류가 있습니다. 마지막으로 성공한 미리보기를 표시합니다.</div>
          <pre className={styles.errorMessage}>{state.message}</pre>
        </div>
      )}

      {connectSource && <div className={styles.connectHint}>연결할 대상을 클릭하세요. (Esc: 취소)</div>}

      <div ref={viewportRef} className={styles.viewport} onClick={onClick}>
        {svgMarkup && (
          // mermaid 가 securityLevel: strict 로 정리한 SVG 다.
          <div
            ref={svgHostRef}
            className={`${styles.svg} ${interactive ? styles.interactive : ""}`}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        )}
      </div>
    </div>
  );
}
