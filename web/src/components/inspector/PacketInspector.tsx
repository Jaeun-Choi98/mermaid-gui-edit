import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { deletePacketBlock, parsePacket, setPacketBlock } from "../../utils/models/packet";
import type { PacketBlock } from "../../utils/models/packet";
import { PACKET_FORMS } from "../palette/guides";
import { DeleteSection, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

function BlockForm({ code, block, onChange }: { code: string; block: PacketBlock; onChange: (c: string) => void }) {
  const [label, setLabel] = useState(block.label);
  const [bits, setBits] = useState(String(block.end - block.start + 1));
  const [start, setStart] = useState(String(block.start));
  const [end, setEnd] = useState(String(block.end));
  const [error, setError] = useState("");

  useEffect(() => {
    setLabel(block.label);
    setBits(String(block.end - block.start + 1));
    setStart(String(block.start));
    setEnd(String(block.end));
    setError("");
  }, [block.label, block.start, block.end]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError("필드 이름을 입력해 주세요.");
      return;
    }
    if (block.form === "bits") {
      const n = Number(bits);
      if (!Number.isInteger(n) || n < 1) {
        setError("비트 수는 1 이상의 정수로 입력해 주세요.");
        return;
      }
      setError("");
      onChange(setPacketBlock(code, block, label, block.start, block.start + n - 1));
      return;
    }
    const s = Number(start);
    const en = Number(end);
    if (!Number.isInteger(s) || !Number.isInteger(en) || s < 0 || en < s) {
      setError("시작/끝 비트를 확인해 주세요. 끝은 시작보다 작을 수 없습니다.");
      return;
    }
    setError("");
    onChange(setPacketBlock(code, block, label, s, en));
  };

  const form = PACKET_FORMS.find((f) => f.key === block.form);

  return (
    <form className={styles.section} onSubmit={submit}>
      <label className={styles.field}>
        <span>
          필드 이름<span className={styles.required}>*</span>
        </span>
        <input value={label} required onChange={(e) => setLabel(e.target.value)} />
      </label>
      {block.form === "bits" ? (
        <label className={styles.field}>
          비트 수
          <input type="number" min={1} value={bits} onChange={(e) => setBits(e.target.value)} />
        </label>
      ) : (
        <div className={styles.row}>
          <label className={styles.field}>
            시작 비트
            <input type="number" min={0} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className={styles.field}>
            끝 비트
            <input type="number" min={0} value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
      )}
      {form && <p className="muted">{form.meaning}</p>}
      {error && <div className={styles.error}>{error}</div>}
      <div className={styles.actions}>
        <span />
        <button type="submit" className="btn">
          적용
        </button>
      </div>
    </form>
  );
}

export function PacketInspector({ code, selection, onChange, onDelete }: InspectorProps) {
  const model = useMemo(() => parsePacket(code), [code]);
  if (selection.kind !== "item") return <NotFound />;
  const block = model.blocks[selection.index];
  if (!block) return <NotFound />;
  return (
    <div className={styles.palette}>
      <InspectorTitle kind="필드" name={`${block.label} (${block.start}–${block.end})`} />
      <BlockForm code={code} block={block} onChange={onChange} />
      <DeleteSection
        message={`"${block.label}" 필드를 삭제합니다. 뒤에 오는 필드는 비트 번호가 앞으로 당겨집니다.`}
        next={deletePacketBlock(code, model, selection.index)}
        onDelete={onDelete}
      />
    </div>
  );
}
