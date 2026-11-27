export interface PaletteProps {
  code: string;
  /** 커서가 있는 줄 다음에 코드 줄을 넣는다 */
  onInsert: (snippet: string) => void;
  /** 코드 전체를 바꾼다 (flowchart 방향 변경 등) */
  onReplaceCode: (code: string) => void;
}
