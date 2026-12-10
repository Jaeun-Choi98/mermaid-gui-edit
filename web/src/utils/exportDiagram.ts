import { loadMermaid } from "./mermaid";

/** 다이어그램 둘레 여백 (CSS px) */
const PADDING = 16;

/** 파일 이름에 쓸 수 없는 문자를 바꾼다. */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\r\n]+/g, "_").trim() || "diagram";
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 다운로드가 시작될 시간을 준 뒤 해제한다.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJson(data: unknown, fileName: string) {
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), fileName);
}

let exportSeq = 0;

/** PNG 배율 선택지 (다이어그램 원래 크기의 몇 배로 그릴지) */
export const PNG_SCALES = [1, 2, 3, 4] as const;
export const DEFAULT_PNG_SCALE = 2;

export type PaperSize = "fit" | "a4" | "a3";
export type Orientation = "auto" | "portrait" | "landscape";
export interface PdfOptions {
  paper: PaperSize;
  orientation: Orientation;
}

export const PAPER_LABEL: Record<PaperSize, string> = {
  fit: "다이어그램 크기",
  a4: "A4",
  a3: "A3",
};
export const ORIENTATION_LABEL: Record<Orientation, string> = {
  auto: "자동",
  portrait: "세로",
  landscape: "가로",
};

/** 용지 크기 (pt, 세로 기준) */
const PAPER_PT: Record<Exclude<PaperSize, "fit">, [number, number]> = {
  a4: [595.28, 841.89],
  a3: [841.89, 1190.55],
};
/** 용지 여백 (pt, 약 12.7mm) */
const PAGE_MARGIN = 36;
/** 화면 1px = 0.75pt */
const PX_TO_PT = 0.75;

/**
 * 브라우저 canvas 크기 제한. 이보다 크면 그리기가 조용히 실패하므로 배율을 낮춘다.
 * (Chrome/Edge 한 변 32,767px·넓이 약 2.7억 px 보다 넉넉히 작게 잡음)
 */
const MAX_SIDE = 16384;
const MAX_AREA = 120_000_000;

interface RenderedSvg {
  el: Element;
  /** 여백을 포함한 다이어그램 크기 (CSS px) */
  width: number;
  height: number;
}

/** 선택 표시나 확대 상태가 없는 깨끗한 SVG 를 새로 그린다. */
async function renderSvg(code: string): Promise<RenderedSvg> {
  const mermaid = await loadMermaid();
  const { svg } = await mermaid.render(`export-${++exportSeq}`, code);

  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const el = doc.documentElement;
  const vb = (el.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((n) => !Number.isFinite(n))) throw new Error("viewBox 없음");
  const [, , w, h] = vb;
  el.setAttribute("width", String(w));
  el.setAttribute("height", String(h));
  el.removeAttribute("style");
  return { el, width: w + PADDING * 2, height: h + PADDING * 2 };
}

/** 내보내기 전에 크기를 보여 주기 위해 다이어그램 크기(여백 포함, CSS px)를 잰다. */
export async function measureDiagram(code: string): Promise<{ width: number; height: number }> {
  const { width, height } = await renderSvg(code);
  return { width, height };
}

/** 이 크기의 다이어그램을 그릴 수 있는 최대 배율 */
export function maxScale(width: number, height: number): number {
  return Math.min(MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height)));
}

async function rasterize(svg: RenderedSvg, scale: number): Promise<{ blob: Blob; dataUrl: string }> {
  const svgBlob = new Blob([new XMLSerializer().serializeToString(svg.el)], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const width = Math.ceil(svg.width * scale);
    const height = Math.ceil(svg.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d context 없음");
    // 투명 배경 대신 흰 배경으로 저장한다.
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim() || "white";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, PADDING * scale, PADDING * scale, (svg.width - PADDING * 2) * scale, (svg.height - PADDING * 2) * scale);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG 생성 실패"))), "image/png"),
    );
    return { blob, dataUrl: canvas.toDataURL("image/png") };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 실제로 쓴 배율을 돌려준다. 다이어그램이 너무 커서 요청한 배율로 그릴 수 없으면 낮춘다. */
export async function exportPng(code: string, title: string, scale: number = DEFAULT_PNG_SCALE): Promise<number> {
  const svg = await renderSvg(code);
  const applied = Math.min(scale, maxScale(svg.width, svg.height));
  const { blob } = await rasterize(svg, applied);
  downloadBlob(blob, `${safeFileName(title)}.png`);
  return applied;
}

/** 페이지 크기(pt)와 그 안에 이미지를 놓을 위치/크기(pt) */
export function pdfLayout(width: number, height: number, opts: PdfOptions) {
  const w = width * PX_TO_PT;
  const h = height * PX_TO_PT;
  if (opts.paper === "fit") return { pageW: w, pageH: h, x: 0, y: 0, w, h };
  const [short, long] = PAPER_PT[opts.paper];
  const landscape = opts.orientation === "auto" ? w > h : opts.orientation === "landscape";
  const pageW = landscape ? long : short;
  const pageH = landscape ? short : long;
  // 용지 여백 안에 비율을 유지해 맞춘다. 작은 다이어그램은 키우지 않는다.
  const fit = Math.min(1, (pageW - PAGE_MARGIN * 2) / w, (pageH - PAGE_MARGIN * 2) / h);
  return { pageW, pageH, x: (pageW - w * fit) / 2, y: PAGE_MARGIN, w: w * fit, h: h * fit };
}

/** PNG 이미지를 넣은 한 페이지짜리 PDF. 용지를 고르면 여백 안에 비율을 유지해 맞춘다. */
export async function exportPdf(code: string, title: string, opts: PdfOptions = { paper: "fit", orientation: "auto" }) {
  const [svg, { jsPDF }] = await Promise.all([renderSvg(code), import("jspdf")]);
  const layout = pdfLayout(svg.width, svg.height, opts);
  // 인쇄해도 선명하도록 놓이는 크기의 2배 해상도로 그린다.
  const placedPx = layout.w / PX_TO_PT;
  const scale = Math.min(Math.max(1, (placedPx / svg.width) * 2), maxScale(svg.width, svg.height));
  const { dataUrl } = await rasterize(svg, scale);
  const pdf = new jsPDF({
    orientation: layout.pageW > layout.pageH ? "landscape" : "portrait",
    unit: "pt",
    format: [layout.pageW, layout.pageH],
    compress: true,
  });
  pdf.addImage(dataUrl, "PNG", layout.x, layout.y, layout.w, layout.h);
  pdf.setProperties({ title });
  downloadBlob(pdf.output("blob"), `${safeFileName(title)}.pdf`);
}
