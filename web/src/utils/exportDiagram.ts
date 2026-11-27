import { loadMermaid } from "./mermaid";

/** 내보내기 이미지 배율. 화면 크기의 2배로 그려서 인쇄해도 선명하게 한다. */
const SCALE = 2;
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

/** 선택 표시나 확대 상태가 없는 깨끗한 SVG 를 새로 그려서 PNG 로 만든다. */
async function renderPng(code: string): Promise<{ blob: Blob; width: number; height: number; dataUrl: string }> {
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

  const svgBlob = new Blob([new XMLSerializer().serializeToString(el)], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const width = Math.ceil((w + PADDING * 2) * SCALE);
    const height = Math.ceil((h + PADDING * 2) * SCALE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d context 없음");
    // 투명 배경 대신 흰 배경으로 저장한다.
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim() || "white";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, PADDING * SCALE, PADDING * SCALE, w * SCALE, h * SCALE);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG 생성 실패"))), "image/png"),
    );
    return { blob, width, height, dataUrl: canvas.toDataURL("image/png") };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportPng(code: string, title: string) {
  const { blob } = await renderPng(code);
  downloadBlob(blob, `${safeFileName(title)}.png`);
}

/** 다이어그램 크기에 맞춘 한 페이지짜리 PDF 에 PNG 이미지를 넣는다. */
export async function exportPdf(code: string, title: string) {
  const [{ width, height, dataUrl }, { jsPDF }] = await Promise.all([renderPng(code), import("jspdf")]);
  // 화면 1px = 0.75pt. SCALE 배로 그렸으므로 되돌린다.
  const w = (width / SCALE) * 0.75;
  const h = (height / SCALE) * 0.75;
  const pdf = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "pt", format: [w, h], compress: true });
  pdf.addImage(dataUrl, "PNG", 0, 0, w, h);
  pdf.setProperties({ title });
  downloadBlob(pdf.output("blob"), `${safeFileName(title)}.pdf`);
}
