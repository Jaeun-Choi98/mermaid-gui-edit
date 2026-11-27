import { GuideTip, Tooltip } from "../Tooltip";
import { ERD_KEYS } from "./guides";
import styles from "./Palette.module.css";

export type KeyName = "PK" | "FK" | "UK";

export interface AttrRow {
  rowId: number;
  type: string;
  name: string;
  keys: KeyName[];
  comment: string;
}

let rowSeq = 0;
export function newRow(type = "string", name = "", keys: KeyName[] = [], comment = ""): AttrRow {
  rowSeq += 1;
  return { rowId: rowSeq, type, name, keys, comment };
}

/** 속성 타입/이름: 공백 없이 영문·숫자·_·-·괄호(varchar(20) 등) */
export const ATTR_TOKEN = /^[A-Za-z_][\w\-()[\],]*$/;

export function invalidRows(rows: AttrRow[]): boolean {
  return rows.some((r) => (r.type.trim() || r.name.trim()) && (!ATTR_TOKEN.test(r.type.trim()) || !ATTR_TOKEN.test(r.name.trim())));
}

/** ERD 속성 편집 줄들 (타입, 이름, 키 토글, 삭제) */
export function AttributeRows({ rows, onChange }: { rows: AttrRow[]; onChange: (rows: AttrRow[]) => void }) {
  const update = (rowId: number, patch: Partial<AttrRow>) => onChange(rows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  const toggleKey = (row: AttrRow, key: KeyName) =>
    update(row.rowId, { keys: row.keys.includes(key) ? row.keys.filter((k) => k !== key) : [...row.keys, key] });

  return (
    <>
      {rows.map((r) => (
        <div key={r.rowId} className={styles.attrRow}>
          <input aria-label="속성 타입" value={r.type} placeholder="타입" onChange={(e) => update(r.rowId, { type: e.target.value })} />
          <input aria-label="속성 이름" value={r.name} placeholder="이름" onChange={(e) => update(r.rowId, { name: e.target.value })} />
          <div className={styles.keyToggle}>
            {ERD_KEYS.map((k) => (
              <Tooltip key={k.key} content={<GuideTip name={k.name} meaning={k.meaning} syntax={k.syntax} />}>
                <button
                  type="button"
                  aria-pressed={r.keys.includes(k.key)}
                  className={r.keys.includes(k.key) ? `${styles.option} ${styles.optionSelected}` : styles.option}
                  onClick={() => toggleKey(r, k.key)}
                >
                  {k.key}
                </button>
              </Tooltip>
            ))}
          </div>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="속성 삭제"
            title="속성 삭제"
            onClick={() => onChange(rows.filter((x) => x.rowId !== r.rowId))}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </div>
      ))}
    </>
  );
}
