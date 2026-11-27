import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { extractFlowNodeIds, getFlowDirection, ID_PATTERN, nextId, quote, setFlowDirection } from "../../utils/mermaidCode";
import { FLOW_DIRECTIONS, FLOW_LINKS, FLOW_SHAPES } from "./guides";
import type { FlowShapeKey } from "./guides";
import { OptionGroup } from "./OptionGroup";
import { ShapeIcon } from "./ShapeIcon";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

export function FlowchartPalette({ code, onInsert, onReplaceCode }: PaletteProps) {
  const uid = useId();
  const nodeIds = useMemo(() => extractFlowNodeIds(code), [code]);
  const direction = getFlowDirection(code) ?? "TD";

  // 노드 추가
  const [shapeKey, setShapeKey] = useState<FlowShapeKey>("rect");
  const [nodeId, setNodeId] = useState("");
  const [nodeText, setNodeText] = useState("");
  const [nodeError, setNodeError] = useState("");
  const shape = FLOW_SHAPES.find((s) => s.key === shapeKey) ?? FLOW_SHAPES[0];
  const suggestedId = nextId("N", nodeIds);
  const effectiveNodeId = nodeId.trim() || suggestedId;

  const addNode = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(effectiveNodeId)) {
      setNodeError("ID는 영문자로 시작하고 영문, 숫자, _만 쓸 수 있습니다.");
      return;
    }
    if (nodeIds.includes(effectiveNodeId)) {
      setNodeError("이미 사용 중인 ID입니다.");
      return;
    }
    const text = nodeText.trim() || effectiveNodeId;
    onInsert(`${effectiveNodeId}${shape.open}${quote(text)}${shape.close}`);
    setNodeId("");
    setNodeText("");
    setNodeError("");
  };

  // 연결 추가
  const [linkKey, setLinkKey] = useState("solid");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkError, setLinkError] = useState("");
  const link = FLOW_LINKS.find((l) => l.key === linkKey) ?? FLOW_LINKS[0];
  const label = linkLabel.trim();
  const linkLine = `${from.trim() || "A"} ${link.arrow}${label ? `|${quote(label)}|` : ""} ${to.trim() || "B"}`;

  const addLink = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(from.trim()) || !ID_PATTERN.test(to.trim())) {
      setLinkError("시작 노드와 끝 노드 ID를 입력해 주세요.");
      return;
    }
    onInsert(linkLine);
    setLinkLabel("");
    setLinkError("");
  };

  const listId = `${uid}-nodes`;

  return (
    <div className={styles.palette}>
      <datalist id={listId}>
        {nodeIds.map((id) => (
          <option key={id} value={id} />
        ))}
      </datalist>

      <fieldset className={styles.section}>
        <legend className={styles.sectionTitle}>방향</legend>
        <OptionGroup
          label="방향"
          options={FLOW_DIRECTIONS}
          value={direction}
          onChange={(dir) => onReplaceCode(setFlowDirection(code, dir))}
        />
      </fieldset>

      <form className={styles.section} onSubmit={addNode}>
        <div className={styles.sectionTitle}>노드 추가</div>
        <OptionGroup
          label="도형"
          grid
          options={FLOW_SHAPES}
          value={shapeKey}
          onChange={setShapeKey}
          renderOption={(o) => (
            <>
              <ShapeIcon shape={o.key} />
              <span>{o.name}</span>
            </>
          )}
        />
        <div className={styles.row}>
          <label className={styles.field}>
            ID
            <input value={nodeId} placeholder={suggestedId} onChange={(e) => setNodeId(e.target.value)} />
          </label>
          <label className={styles.field}>
            텍스트
            <input value={nodeText} placeholder={shape.meaning} onChange={(e) => setNodeText(e.target.value)} />
          </label>
        </div>
        {nodeError && <div className={styles.error}>{nodeError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={shape.syntax}>
            {effectiveNodeId}
            {shape.open}…{shape.close}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addLink}>
        <div className={styles.sectionTitle}>연결 추가</div>
        <OptionGroup label="연결선" options={FLOW_LINKS} value={linkKey} onChange={setLinkKey} />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              시작 노드<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={from} required onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              끝 노드<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={to} required onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <label className={styles.field}>
          라벨
          <input value={linkLabel} placeholder="예: 예, 아니오" onChange={(e) => setLinkLabel(e.target.value)} />
        </label>
        {linkError && <div className={styles.error}>{linkError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={linkLine}>
            {linkLine}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>
    </div>
  );
}
