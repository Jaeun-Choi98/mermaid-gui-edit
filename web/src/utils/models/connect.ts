import type { DiagramType } from "../../types/diagram";
import type { Selection } from "../../types/selection";
import { connectErd, parseErd } from "./erd";
import { connectFlow, parseFlowchart } from "./flowchart";
import { connectSequence, parseSequence } from "./sequence";
import { connectState, parseState } from "./state";

/** 미리보기에서 "연결하기"를 시작할 수 있는 요소인지 */
export function canConnect(type: DiagramType, sel: Selection | null): boolean {
  return !!sel && sel.kind === "node" && ["flowchart", "sequence", "erd", "state"].includes(type);
}

/** 연결 목록을 비교용 문자열로 만든다. */
function edgeKeys(type: DiagramType, code: string): string[] {
  switch (type) {
    case "flowchart":
      return parseFlowchart(code).edges.map((e) => `${e.from}>${e.to}>${e.arrow}>${e.label}`);
    case "sequence":
      return parseSequence(code).messages.map((m) => m.line.text.trim());
    case "erd":
      return parseErd(code).relations.map((r) => r.line.text.trim());
    case "state":
      return parseState(code).transitions.map((t) => t.line.text.trim());
    default:
      return [];
  }
}

/**
 * from → to 연결을 코드에 추가하고, 새 연결의 순서(index)를 돌려준다.
 * 연결할 수 없으면 null.
 */
export function connect(
  type: DiagramType,
  code: string,
  from: Selection,
  to: Selection,
): { code: string; edgeIndex: number } | null {
  if (from.kind !== "node" || to.kind !== "node") return null;
  let next: string;
  switch (type) {
    case "flowchart":
      next = connectFlow(code, from.id, to.id);
      break;
    case "sequence":
      next = connectSequence(code, from.id, to.id);
      break;
    case "erd":
      next = connectErd(code, from.id, to.id);
      break;
    case "state":
      next = connectState(code, parseState(code), from, to);
      break;
    default:
      return null;
  }
  // 새로 생긴 연결의 위치: 앞에서부터 비교해서 처음 달라지는 곳
  const before = edgeKeys(type, code);
  const after = edgeKeys(type, next);
  let i = 0;
  while (i < before.length && before[i] === after[i]) i++;
  return { code: next, edgeIndex: Math.min(i, after.length - 1) };
}
