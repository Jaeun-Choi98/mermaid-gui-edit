import type { InsertResult } from "../../utils/mermaidCode";

export interface PaletteProps {
  code: string;
  /** 커서가 있는 줄 다음에 코드 줄을 넣는다 */
  onInsert: (snippet: string) => void;
  /** onInsert 를 했을 때의 결과를 미리 본다 (코드는 바꾸지 않음). 넣을 위치에 따라 검사할 때 쓴다 */
  previewInsert: (snippet: string) => InsertResult;
  /** 코드 전체를 바꾼다 (flowchart 방향 변경 등) */
  onReplaceCode: (code: string) => void;
}
