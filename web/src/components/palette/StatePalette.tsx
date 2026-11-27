import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { oneLine } from "../../utils/models/common";
import { parseState, START_END } from "../../utils/models/state";
import { ID_PATTERN, nextId } from "../../utils/mermaidCode";
import { GuideTip, Tooltip } from "../Tooltip";
import { STATE_KINDS, STATE_NOTE_POSITIONS, STATE_START_END, STATE_TRANSITION } from "./guides";
import { OptionGroup } from "./OptionGroup";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

type StateKind = (typeof STATE_KINDS)[number]["key"];

export function StatePalette({ code, onInsert }: PaletteProps) {
  const uid = useId();
  const listId = `${uid}-states`;
  const ids = useMemo(() => [...parseState(code).states.keys()], [code]);

  // 상태
  const [kind, setKind] = useState<StateKind>("state");
  const [sId, setSId] = useState("");
  const [sLabel, setSLabel] = useState("");
  const [sError, setSError] = useState("");
  const suggested = nextId("S", ids);
  const effectiveId = sId.trim() || suggested;

  const addState = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(effectiveId)) {
      setSError("ID는 영문자로 시작하고 영문, 숫자, _만 쓸 수 있습니다.");
      return;
    }
    if (ids.includes(effectiveId)) {
      setSError("이미 사용 중인 ID입니다.");
      return;
    }
    const label = oneLine(sLabel);
    let snippet: string;
    switch (kind) {
      case "state":
        snippet = label ? `${effectiveId} : ${label}` : effectiveId;
        break;
      case "composite":
        snippet = `state ${effectiveId} {\n    [*] --> ${effectiveId}_1\n}${label ? `\n${effectiveId} : ${label}` : ""}`;
        break;
      default:
        snippet = `state ${effectiveId} <<${kind}>>`;
    }
    onInsert(snippet);
    setSId("");
    setSLabel("");
    setSError("");
  };

  // 전이
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tLabel, setTLabel] = useState("");
  const [tError, setTError] = useState("");
  const endpoint = (v: string) => v.trim() === START_END || ID_PATTERN.test(v.trim());
  const tLine = `${from.trim() || "A"} --> ${to.trim() || "B"}${oneLine(tLabel) ? ` : ${oneLine(tLabel)}` : ""}`;

  const addTransition = (e: FormEvent) => {
    e.preventDefault();
    if (!endpoint(from) || !endpoint(to)) {
      setTError("시작과 끝 상태 ID를 입력해 주세요. 시작/종료는 [*] 입니다.");
      return;
    }
    onInsert(tLine);
    setTLabel("");
    setTError("");
  };

  // 노트
  const [nPos, setNPos] = useState("right of");
  const [nTarget, setNTarget] = useState("");
  const [nText, setNText] = useState("");
  const [nError, setNError] = useState("");

  const addNote = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(nTarget.trim())) {
      setNError("대상 상태 ID를 입력해 주세요.");
      return;
    }
    onInsert(`note ${nPos} ${nTarget.trim()} : ${oneLine(nText) || "설명"}`);
    setNText("");
    setNError("");
  };

  return (
    <div className={styles.palette}>
      <datalist id={listId}>
        <option value={START_END} />
        {ids.map((id) => (
          <option key={id} value={id} />
        ))}
      </datalist>

      <form className={styles.section} onSubmit={addState}>
        <div className={styles.sectionTitle}>상태 추가</div>
        <OptionGroup label="상태 종류" options={STATE_KINDS} value={kind} onChange={setKind} />
        <div className={styles.row}>
          <label className={styles.field}>
            ID
            <input value={sId} placeholder={suggested} onChange={(e) => setSId(e.target.value)} />
          </label>
          <label className={styles.field}>
            설명
            <input value={sLabel} placeholder="예: 대기" disabled={kind !== "state" && kind !== "composite"} onChange={(e) => setSLabel(e.target.value)} />
          </label>
        </div>
        {sError && <div className={styles.error}>{sError}</div>}
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addTransition}>
        <div className={styles.sectionTitle}>
          <Tooltip content={<GuideTip {...STATE_TRANSITION} />}>
            <span tabIndex={0}>전이 추가</span>
          </Tooltip>
        </div>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              시작 상태<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={from} required onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              끝 상태<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={to} required onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <div className={styles.optionRow}>
          <Tooltip content={<GuideTip {...STATE_START_END} />}>
            <button type="button" className={styles.option} onClick={() => setFrom(START_END)}>
              [*] 시작
            </button>
          </Tooltip>
          <Tooltip content={<GuideTip {...STATE_START_END} />}>
            <button type="button" className={styles.option} onClick={() => setTo(START_END)}>
              [*] 종료
            </button>
          </Tooltip>
        </div>
        <label className={styles.field}>
          라벨 (이벤트/조건)
          <input value={tLabel} placeholder="예: 시작 버튼" onChange={(e) => setTLabel(e.target.value)} />
        </label>
        {tError && <div className={styles.error}>{tError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={tLine}>
            {tLine}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addNote}>
        <div className={styles.sectionTitle}>노트 추가</div>
        <OptionGroup label="노트 위치" options={STATE_NOTE_POSITIONS} value={nPos} onChange={setNPos} />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              대상<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={nTarget} required onChange={(e) => setNTarget(e.target.value)} />
          </label>
          <label className={styles.field}>
            내용
            <input value={nText} onChange={(e) => setNText(e.target.value)} />
          </label>
        </div>
        {nError && <div className={styles.error}>{nError}</div>}
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>
    </div>
  );
}
