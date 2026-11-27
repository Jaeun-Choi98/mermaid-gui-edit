import type { Mermaid } from "mermaid";

let mermaidPromise: Promise<Mermaid> | null = null;

/** mermaid 는 크기가 커서 처음 그릴 때 불러온다 (번들 분리). */
export function loadMermaid(): Promise<Mermaid> {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then(({ default: mermaid }) => {
      const fontFamily = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim();
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "neutral",
        fontFamily: fontFamily || undefined,
        // 라벨을 HTML(foreignObject) 대신 SVG 텍스트로 그린다.
        // HTML 라벨이 있으면 PNG/PDF 내보내기 시 canvas 가 오염되어 저장할 수 없다.
        htmlLabels: false,
        flowchart: { htmlLabels: false },
        // 파싱 실패 시 mermaid 가 문서에 오류 그림을 붙이지 않게 한다. 오류는 직접 보여준다.
        suppressErrorRendering: true,
      });
      return mermaid;
    });
  }
  return mermaidPromise;
}
