import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { extractParticipantIds, ID_PATTERN } from "../../utils/mermaidCode";
import { activeCountBefore, fixActivations } from "../../utils/models/sequence";
import { GuideTip, Tooltip } from "../Tooltip";
import { SEQ_ACTIVATIONS, SEQ_BLOCKS, SEQ_MESSAGES, SEQ_NOTE_POSITIONS, SEQ_PARTICIPANTS } from "./guides";
import { OptionGroup } from "./OptionGroup";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

/** 줄바꿈과 ';'(문장 구분자)를 빼서 한 줄 문법이 깨지지 않게 한다. */
function oneLine(text: string): string {
  return text.replace(/[\r\n;]+/g, " ").trim();
}

export function SequencePalette({ code, onInsert, previewInsert }: PaletteProps) {
  const uid = useId();
  const ids = useMemo(() => extractParticipantIds(code), [code]);
  const listId = `${uid}-participants`;

  // 참여자
  const [pType, setPType] = useState<"participant" | "actor">("participant");
  const [pId, setPId] = useState("");
  const [pAlias, setPAlias] = useState("");
  const [pError, setPError] = useState("");

  const addParticipant = (e: FormEvent) => {
    e.preventDefault();
    const id = pId.trim();
    if (!ID_PATTERN.test(id)) {
      setPError("ID는 영문자로 시작하고 영문, 숫자, _만 쓸 수 있습니다.");
      return;
    }
    if (ids.includes(id)) {
      setPError("이미 사용 중인 ID입니다.");
      return;
    }
    const alias = oneLine(pAlias);
    onInsert(`${pType} ${id}${alias ? ` as ${alias}` : ""}`);
    setPId("");
    setPAlias("");
    setPError("");
  };

  // 메시지
  const [mKey, setMKey] = useState("sync");
  const [mFrom, setMFrom] = useState("");
  const [mTo, setMTo] = useState("");
  const [mText, setMText] = useState("");
  const [mAct, setMAct] = useState<"" | "+" | "-">("");
  const [mError, setMError] = useState("");
  const msg = SEQ_MESSAGES.find((m) => m.key === mKey) ?? SEQ_MESSAGES[0];
  const msgLine = `${mFrom.trim() || "A"}${msg.arrow}${mAct}${mTo.trim() || "B"}: ${oneLine(mText) || "메시지"}`;

  const addMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!ID_PATTERN.test(mFrom.trim()) || !ID_PATTERN.test(mTo.trim())) {
      setMError("보내는 쪽과 받는 쪽 ID를 입력해 주세요.");
      return;
    }
    if (mAct === "-") {
      // 넣을 위치 바로 앞에서 보내는 쪽이 활성화되어 있어야 비활성화할 수 있다 (아니면 Mermaid 가 그리지 못함).
      const r = previewInsert(msgLine);
      const lineIndex = r.code.slice(0, r.cursor).split("\n").length - 1;
      if (activeCountBefore(r.code, lineIndex, mFrom.trim()) === 0) {
        setMError(`${mFrom.trim()}이(가) 넣을 위치에서 활성화되어 있지 않아 비활성화할 수 없습니다. 활성화를 바꾸거나, 커서를 활성화된 뒤의 줄로 옮겨 주세요.`);
        return;
      }
      // 중간에 넣으면 뒤쪽 메시지의 비활성화 짝을 빼앗을 수 있다.
      const broken = (c: string) => fixActivations(c) !== c;
      if (broken(r.code) && !broken(code)) {
        setMError("이 위치에 넣으면 뒤쪽 메시지의 비활성화 짝이 맞지 않게 됩니다. 활성화를 바꾸거나 커서를 옮겨 주세요.");
        return;
      }
    }
    onInsert(msgLine);
    setMText("");
    setMError("");
  };

  // 블록
  const [cond, setCond] = useState("");

  // 노트
  const [nPos, setNPos] = useState("over");
  const [nTarget, setNTarget] = useState("");
  const [nText, setNText] = useState("");
  const [nError, setNError] = useState("");
  const noteLine = `Note ${nPos} ${nTarget.trim() || "A"}: ${oneLine(nText) || "설명"}`;

  const addNote = (e: FormEvent) => {
    e.preventDefault();
    const targets = nTarget.split(",").map((t) => t.trim());
    if (targets.length === 0 || targets.some((t) => !ID_PATTERN.test(t)) || (nPos !== "over" && targets.length > 1)) {
      setNError(nPos === "over" ? "대상 참여자 ID를 입력해 주세요. (두 명은 쉼표로 구분)" : "대상 참여자 ID 하나를 입력해 주세요.");
      return;
    }
    onInsert(noteLine);
    setNText("");
    setNError("");
  };

  return (
    <div className={styles.palette}>
      <datalist id={listId}>
        {ids.map((id) => (
          <option key={id} value={id} />
        ))}
      </datalist>

      <form className={styles.section} onSubmit={addParticipant}>
        <div className={styles.sectionTitle}>참여자 추가</div>
        <OptionGroup label="참여자 종류" options={SEQ_PARTICIPANTS} value={pType} onChange={setPType} />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              ID<span className={styles.required}>*</span>
            </span>
            <input value={pId} required placeholder="예: Server" onChange={(e) => setPId(e.target.value)} />
          </label>
          <label className={styles.field}>
            표시 이름
            <input value={pAlias} placeholder="예: 서버" onChange={(e) => setPAlias(e.target.value)} />
          </label>
        </div>
        {pError && <div className={styles.error}>{pError}</div>}
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addMessage}>
        <div className={styles.sectionTitle}>메시지 추가</div>
        <OptionGroup
          label="메시지 종류"
          grid
          options={SEQ_MESSAGES}
          value={mKey}
          onChange={setMKey}
          renderOption={(o) => (
            <>
              <span className={styles.mono}>{o.arrow}</span>
              <span>{o.name}</span>
            </>
          )}
        />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              보내는 쪽<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={mFrom} required onChange={(e) => setMFrom(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              받는 쪽<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={mTo} required onChange={(e) => setMTo(e.target.value)} />
          </label>
        </div>
        <label className={styles.field}>
          내용
          <input value={mText} placeholder="예: 로그인 요청" onChange={(e) => setMText(e.target.value)} />
        </label>
        <div className={styles.field}>
          활성화
          <OptionGroup label="활성화" options={SEQ_ACTIVATIONS} value={mAct} onChange={setMAct} />
        </div>
        {mError && <div className={styles.error}>{mError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={msgLine}>
            {msgLine}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <div className={styles.section}>
        <div className={styles.sectionTitle}>블록 추가</div>
        <label className={styles.field}>
          조건 / 설명
          <input value={cond} placeholder="예: 재시도 3회" onChange={(e) => setCond(e.target.value)} />
        </label>
        <div className={styles.optionGrid}>
          {SEQ_BLOCKS.map((b) => (
            <Tooltip key={b.key} content={<GuideTip name={b.name} meaning={b.meaning} syntax={b.syntax} />}>
              <button
                type="button"
                className={styles.option}
                onClick={() => {
                  onInsert(b.template(oneLine(cond)));
                  setCond("");
                }}
              >
                <span className={styles.mono}>{b.key}</span>
                <span>{b.name}</span>
              </button>
            </Tooltip>
          ))}
        </div>
      </div>

      <form className={styles.section} onSubmit={addNote}>
        <div className={styles.sectionTitle}>노트 추가</div>
        <OptionGroup label="노트 위치" options={SEQ_NOTE_POSITIONS} value={nPos} onChange={setNPos} />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              대상<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={nTarget} required placeholder="A 또는 A,B" onChange={(e) => setNTarget(e.target.value)} />
          </label>
          <label className={styles.field}>
            내용
            <input value={nText} onChange={(e) => setNText(e.target.value)} />
          </label>
        </div>
        {nError && <div className={styles.error}>{nError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`} title={noteLine}>
            {noteLine}
          </span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>
    </div>
  );
}
