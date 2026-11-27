import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { packetBlockLine, parsePacket, setPacketTitle } from "../../utils/models/packet";
import { GuideTip, Tooltip } from "../Tooltip";
import { PACKET_FORMS, PACKET_PRESETS, PACKET_TITLE } from "./guides";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

export function PacketPalette({ code, onInsert, onReplaceCode }: PaletteProps) {
  const model = useMemo(() => parsePacket(code), [code]);
  const nextBit = model.blocks.length ? Math.max(...model.blocks.map((b) => b.end)) + 1 : 0;

  const [title, setTitle] = useState("");
  const applyTitle = (e: FormEvent) => {
    e.preventDefault();
    onReplaceCode(setPacketTitle(code, model, title));
    setTitle("");
  };

  const [bits, setBits] = useState("16");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const n = Number(bits);
  const valid = Number.isInteger(n) && n >= 1 && n <= 1024;

  const addField = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setError("비트 수는 1 이상의 정수로 입력해 주세요.");
      return;
    }
    if (!label.trim()) {
      setError("필드 이름을 입력해 주세요.");
      return;
    }
    onInsert(packetBlockLine(n, label));
    setLabel("");
    setError("");
  };

  return (
    <div className={styles.palette}>
      <form className={styles.section} onSubmit={applyTitle}>
        <div className={styles.sectionTitle}>
          <Tooltip content={<GuideTip {...PACKET_TITLE} />}>
            <span tabIndex={0}>제목</span>
          </Tooltip>
        </div>
        <label className={styles.field}>
          제목 (비우면 삭제)
          <input value={title} placeholder={model.title?.text ?? "예: TCP 헤더"} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            적용
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addField}>
        <div className={styles.sectionTitle}>
          <Tooltip content={<GuideTip {...PACKET_FORMS[0]} />}>
            <span tabIndex={0}>필드 추가</span>
          </Tooltip>
        </div>
        <div className={styles.field}>
          자주 쓰는 크기
          <div className={styles.optionRow}>
            {PACKET_PRESETS.map((p) => (
              <Tooltip key={p.key} content={<GuideTip name={p.name} meaning={p.meaning} syntax={p.syntax} />}>
                <button
                  type="button"
                  className={n === p.bits ? `${styles.option} ${styles.optionSelected}` : styles.option}
                  onClick={() => setBits(String(p.bits))}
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
              비트 수<span className={styles.required}>*</span>
            </span>
            <input type="number" min={1} max={1024} value={bits} required onChange={(e) => setBits(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              필드 이름<span className={styles.required}>*</span>
            </span>
            <input value={label} required placeholder="예: Source Port" onChange={(e) => setLabel(e.target.value)} />
          </label>
        </div>
        {error && <div className={styles.error}>{error}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`}>
            {valid ? `${nextBit}–${nextBit + n - 1}번 비트` : ""}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>표기 방법</div>
        <div className={styles.optionRow}>
          {PACKET_FORMS.map((f) => (
            <Tooltip key={f.key} content={<GuideTip name={f.name} meaning={f.meaning} syntax={f.syntax} />}>
              <span tabIndex={0} className={styles.option}>
                {f.name}
              </span>
            </Tooltip>
          ))}
        </div>
      </div>
    </div>
  );
}
