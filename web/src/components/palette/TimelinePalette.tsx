import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { addEventToPeriod, cleanTimelineText, parseTimeline, periodLine, setTimelineTitle } from "../../utils/models/timeline";
import { GuideTip, Tooltip } from "../Tooltip";
import type { Guide } from "./guides";
import { TIMELINE_GUIDES } from "./guides";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

function Title({ guide, children }: { guide: Guide; children: string }) {
  return (
    <div className={styles.sectionTitle}>
      <Tooltip content={<GuideTip {...guide} />}>
        <span tabIndex={0}>{children}</span>
      </Tooltip>
    </div>
  );
}

export function TimelinePalette({ code, onInsert, onReplaceCode }: PaletteProps) {
  const uid = useId();
  const model = useMemo(() => parseTimeline(code), [code]);
  const periods = model.items.filter((i) => i.kind === "period");

  // 제목
  const [title, setTitle] = useState("");
  const applyTitle = (e: FormEvent) => {
    e.preventDefault();
    onReplaceCode(setTimelineTitle(code, model, title));
    setTitle("");
  };

  // 구간
  const [section, setSection] = useState("");
  const [secError, setSecError] = useState("");
  const addSection = (e: FormEvent) => {
    e.preventDefault();
    const s = cleanTimelineText(section);
    if (!s) {
      setSecError("구간 이름을 입력해 주세요.");
      return;
    }
    onInsert(`section ${s}`);
    setSection("");
    setSecError("");
  };

  // 시점
  const [period, setPeriod] = useState("");
  const [events, setEvents] = useState("");
  const [pError, setPError] = useState("");
  const addPeriod = (e: FormEvent) => {
    e.preventDefault();
    if (!cleanTimelineText(period)) {
      setPError("시점을 입력해 주세요.");
      return;
    }
    // 구간 아래에 넣을 때 보기 좋게 한 단계 더 들여쓴다.
    onInsert(`    ${periodLine(period, events.split(","))}`);
    setPeriod("");
    setEvents("");
    setPError("");
  };

  // 기존 시점에 사건 추가
  const [target, setTarget] = useState("");
  const [event, setEvent] = useState("");
  const [eError, setEError] = useState("");
  const addEvent = (e: FormEvent) => {
    e.preventDefault();
    const p = periods.find((x) => x.text === target.trim());
    if (!p) {
      setEError("목록에 있는 시점을 선택해 주세요.");
      return;
    }
    if (!cleanTimelineText(event)) {
      setEError("사건을 입력해 주세요.");
      return;
    }
    onReplaceCode(addEventToPeriod(code, p, event));
    setEvent("");
    setEError("");
  };

  const listId = `${uid}-periods`;

  return (
    <div className={styles.palette}>
      <datalist id={listId}>
        {periods.map((p, i) => (
          <option key={`${p.text}-${i}`} value={p.text} />
        ))}
      </datalist>

      <form className={styles.section} onSubmit={applyTitle}>
        <Title guide={TIMELINE_GUIDES.title}>제목</Title>
        <label className={styles.field}>
          제목 (비우면 삭제)
          <input value={title} placeholder={model.title?.text ?? "예: 프로젝트 일정"} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            적용
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addSection}>
        <Title guide={TIMELINE_GUIDES.section}>구간 추가</Title>
        <label className={styles.field}>
          <span>
            구간 이름<span className={styles.required}>*</span>
          </span>
          <input value={section} required placeholder="예: 개발" onChange={(e) => setSection(e.target.value)} />
        </label>
        {secError && <div className={styles.error}>{secError}</div>}
        <div className={styles.actions}>
          <span />
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addPeriod}>
        <Title guide={TIMELINE_GUIDES.period}>시점 추가</Title>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              시점<span className={styles.required}>*</span>
            </span>
            <input value={period} required placeholder="예: 2024" onChange={(e) => setPeriod(e.target.value)} />
          </label>
          <label className={styles.field}>
            사건 (쉼표로 구분)
            <input value={events} placeholder="예: 출시, 회고" onChange={(e) => setEvents(e.target.value)} />
          </label>
        </div>
        {pError && <div className={styles.error}>{pError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`}>{periodLine(period || "시점", events.split(","))}</span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addEvent}>
        <Title guide={TIMELINE_GUIDES.event}>사건 추가</Title>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              시점<span className={styles.required}>*</span>
            </span>
            <input list={listId} value={target} required onChange={(e) => setTarget(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>
              사건<span className={styles.required}>*</span>
            </span>
            <input value={event} required onChange={(e) => setEvent(e.target.value)} />
          </label>
        </div>
        {eError && <div className={styles.error}>{eError}</div>}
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
