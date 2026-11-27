import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { extractEntityNames, ID_PATTERN, quote } from "../../utils/mermaidCode";
import { GuideTip, Tooltip } from "../Tooltip";
import { AttributeRows, invalidRows, newRow } from "./AttributeRows";
import type { AttrRow } from "./AttributeRows";
import { ERD_CARDINALITIES, ERD_KEYS, ERD_LINES, ERD_PRESETS } from "./guides";
import { OptionGroup } from "./OptionGroup";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

export function ErdPalette({ code, onInsert }: PaletteProps) {
  const uid = useId();
  const entities = useMemo(() => extractEntityNames(code), [code]);
  const listId = `${uid}-entities`;

  // 엔티티
  const [entity, setEntity] = useState("");
  const [rows, setRows] = useState<AttrRow[]>(() => [newRow("string", "id", ["PK"])]);
  const [eError, setEError] = useState("");

  const addEntity = (e: FormEvent) => {
    e.preventDefault();
    const name = entity.trim();
    if (!ID_PATTERN.test(name)) {
      setEError("엔티티 이름은 영문자로 시작하고 영문, 숫자, _만 쓸 수 있습니다.");
      return;
    }
    if (entities.includes(name)) {
      setEError("이미 있는 엔티티입니다.");
      return;
    }
    const filled = rows.filter((r) => r.type.trim() || r.name.trim());
    if (invalidRows(filled)) {
      setEError("속성 타입과 이름은 공백 없이 영문자로 시작해야 합니다.");
      return;
    }
    const lines = filled.map((r) => {
      const keys = ERD_KEYS.map((k) => k.key).filter((k) => r.keys.includes(k));
      return `    ${r.type.trim()} ${r.name.trim()}${keys.length ? ` ${keys.join(", ")}` : ""}`;
    });
    onInsert(lines.length ? `${name} {\n${lines.join("\n")}\n}` : `${name} {\n}`);
    setEntity("");
    setRows([newRow("string", "id", ["PK"])]);
    setEError("");
  };

  // 관계
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [leftKey, setLeftKey] = useState("exactlyOne");
  const [rightKey, setRightKey] = useState("zeroOrMore");
  const [lineKey, setLineKey] = useState("identifying");
  const [relLabel, setRelLabel] = useState("");
  const [rError, setRError] = useState("");
  const left = ERD_CARDINALITIES.find((c) => c.key === leftKey) ?? ERD_CARDINALITIES[0];
  const right = ERD_CARDINALITIES.find((c) => c.key === rightKey) ?? ERD_CARDINALITIES[0];
  const line = ERD_LINES.find((l) => l.key === lineKey) ?? ERD_LINES[0];
  const relLine = `${a.trim() || "A"} ${left.left}${line.line}${right.right} ${b.trim() || "B"} : ${quote(relLabel.trim())}`;
  const nameA = a.trim() || "A";
  const nameB = b.trim() || "B";

  const addRelation = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(a.trim()) || !ID_PATTERN.test(b.trim())) {
      setRError("두 엔티티 이름을 입력해 주세요.");
      return;
    }
    onInsert(relLine);
    setRelLabel("");
    setRError("");
  };

  return (
    <div className={styles.palette}>
      <datalist id={listId}>
        {entities.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <form className={styles.section} onSubmit={addEntity}>
        <div className={styles.sectionTitle}>엔티티 추가</div>
        <label className={styles.field}>
          <span>
            엔티티 이름<span className={styles.required}>*</span>
          </span>
          <input value={entity} required placeholder="예: CUSTOMER" onChange={(e) => setEntity(e.target.value)} />
        </label>
        <div className={styles.field}>속성 (타입, 이름, 키)</div>
        <AttributeRows rows={rows} onChange={setRows} />
        {eError && <div className={styles.error}>{eError}</div>}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={() => setRows((rs) => [...rs, newRow()])}>
            속성 추가
          </button>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addRelation}>
        <div className={styles.sectionTitle}>관계 추가</div>
        <div className={styles.field}>
          자주 쓰는 관계
          <div className={styles.optionRow}>
            {ERD_PRESETS.map((p) => (
              <Tooltip key={p.key} content={<GuideTip name={p.name} meaning={p.meaning} syntax={p.syntax} />}>
                <button
                  type="button"
                  className={leftKey === p.left && rightKey === p.right ? `${styles.option} ${styles.optionSelected}` : styles.option}
                  onClick={() => {
                    setLeftKey(p.left);
                    setRightKey(p.right);
                  }}
                >
                  {p.name}
                </button>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              엔티티 A<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={a} required onChange={(e) => setA(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              엔티티 B<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={b} required onChange={(e) => setB(e.target.value)} />
          </label>
        </div>
        <div className={styles.field}>
          {nameB} 하나당 {nameA}의 개수
          <OptionGroup label="A쪽 개수" options={ERD_CARDINALITIES} value={leftKey} onChange={setLeftKey} />
        </div>
        <div className={styles.field}>
          {nameA} 하나당 {nameB}의 개수
          <OptionGroup label="B쪽 개수" options={ERD_CARDINALITIES} value={rightKey} onChange={setRightKey} />
        </div>
        <div className={styles.field}>
          관계선
          <OptionGroup label="관계선" options={ERD_LINES} value={lineKey} onChange={setLineKey} />
        </div>
        <label className={styles.field}>
          관계 이름
          <input value={relLabel} placeholder="예: 주문한다" onChange={(e) => setRelLabel(e.target.value)} />
        </label>
        {rError && <div className={styles.error}>{rError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={relLine}>
            {relLine}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>
    </div>
  );
}
