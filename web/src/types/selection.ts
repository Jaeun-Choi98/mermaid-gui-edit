/**
 * 미리보기에서 클릭한 요소. 코드 모델의 요소와 대응한다.
 * - node: flowchart 노드, state 상태, ERD 엔티티, sequence 참여자, gitGraph 브랜치, gantt 구간 (id/이름으로 식별)
 * - edge: flowchart 연결, state 전이, ERD 관계, sequence 메시지 (코드에 나온 순서)
 * - note: sequence 노트 (코드 순서)
 * - item: timeline 항목, packet 필드, gitGraph 커밋, gantt 작업 (코드 순서)
 */
export type Selection =
  | { kind: "node"; id: string; scope?: string | null }
  | { kind: "edge"; index: number }
  | { kind: "note"; index: number }
  | { kind: "item"; index: number };

export function sameSelection(a: Selection | null, b: Selection | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  if (a.kind === "node" && b.kind === "node") return a.id === b.id && (a.scope ?? null) === (b.scope ?? null);
  if ("index" in a && "index" in b) return a.index === b.index;
  return false;
}
