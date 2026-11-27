import { DIAGRAM_TYPE_LABEL } from "../types/diagram";
import type { DiagramSummary } from "../types/diagram";
import { formatDateTime } from "../utils/format";
import styles from "./DiagramList.module.css";

export type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; items: DiagramSummary[] };

interface DiagramListProps {
  state: ListState;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRetry: () => void;
}

export function DiagramList({ state, selectedId, onSelect, onRetry }: DiagramListProps) {
  if (state.status === "loading") {
    return <p className={styles.message}>목록을 불러오는 중입니다.</p>;
  }
  if (state.status === "error") {
    return (
      <div className={styles.message}>
        <p className={styles.error}>{state.message}</p>
        <button type="button" className="btn" onClick={onRetry}>
          다시 조회
        </button>
      </div>
    );
  }
  if (state.items.length === 0) {
    return <p className={styles.message}>저장된 다이어그램이 없습니다.</p>;
  }

  return (
    <ul className={styles.list}>
      {state.items.map((d) => (
        <li key={d.id}>
          <button
            type="button"
            className={d.id === selectedId ? `${styles.item} ${styles.selected}` : styles.item}
            aria-current={d.id === selectedId ? "true" : undefined}
            onClick={() => onSelect(d.id)}
          >
            <span className={`${styles.title} ellipsis`} title={d.title}>
              {d.title}
            </span>
            <span className={styles.meta}>
              {DIAGRAM_TYPE_LABEL[d.type] ?? d.type} · {formatDateTime(d.updatedAt)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
