import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  excludesWeekends,
  GANTT_DEFAULT_DATE_FORMAT,
  ganttTaskLine,
  ganttTaskProblem,
  parseGantt,
  sectionLine,
  cleanGanttName,
  setGanttTitle,
  setGanttWeekends,
} from "../../utils/models/gantt";
import type { GanttTaskFields } from "../../utils/models/gantt";
import { GuideTip, Tooltip } from "../Tooltip";
import type { Guide } from "./guides";
import { GANTT_GUIDES, GANTT_MARKS, GANTT_STARTS, GANTT_STATUSES, GANTT_WEEKENDS } from "./guides";
import { OptionGroup } from "./OptionGroup";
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

type Status = (typeof GANTT_STATUSES)[number]["key"];
type Mark = (typeof GANTT_MARKS)[number]["key"];
type StartMode = (typeof GANTT_STARTS)[number]["key"];

export function GanttPalette({ code, onInsert, onReplaceCode }: PaletteProps) {
  const model = useMemo(() => parseGantt(code), [code]);
  const ids = new Set(model.tasks.map((t) => t.id).filter(Boolean));
  const withId = model.tasks.filter((t) => t.id);
  // dateFormat 이 기본값이면 날짜 선택 칸을, 아니면 그 형식대로 직접 입력받는다.
  const datePicker = model.dateFormat === GANTT_DEFAULT_DATE_FORMAT;

  // 제목
  const [title, setTitle] = useState("");
  const applyTitle = (e: FormEvent) => {
    e.preventDefault();
    onReplaceCode(setGanttTitle(code, model, title));
    setTitle("");
  };

  // 구간
  const [section, setSection] = useState("");
  const [sError, setSError] = useState("");
  const addSection = (e: FormEvent) => {
    e.preventDefault();
    if (!cleanGanttName(section)) {
      setSError("구간 이름을 입력해 주세요.");
      return;
    }
    onInsert(sectionLine(section));
    setSection("");
    setSError("");
  };

  // 작업
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [status, setStatus] = useState<Status>("planned");
  const [mark, setMark] = useState<Mark>("normal");
  // 작업이 하나도 없으면 "앞 작업 뒤" 로 시작할 수 없다.
  const [startMode, setStartMode] = useState<StartMode>("prev");
  const mode: StartMode = !model.tasks.length && startMode === "prev" ? "date" : startMode === "after" && !withId.length ? "date" : startMode;
  const [date, setDate] = useState("");
  const [after, setAfter] = useState("");
  const afterTarget = withId.some((t) => t.id === after) ? after : (withId[0]?.id ?? "");
  const [days, setDays] = useState("3");
  const [tError, setTError] = useState("");

  const fields: GanttTaskFields = {
    name,
    status: status === "planned" ? "" : status,
    crit: mark === "crit",
    milestone: mark === "milestone",
    id,
    start: mode === "date" ? date : mode === "after" && afterTarget ? `after ${afterTarget}` : "",
    end: days.trim() ? `${days.trim()}d` : "",
  };

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "date" && !date.trim()) {
      setTError("시작 날짜를 입력해 주세요.");
      return;
    }
    if (!/^\d+$/.test(days.trim())) {
      setTError("기간은 0 이상의 정수(일)로 입력해 주세요.");
      return;
    }
    const problem = ganttTaskProblem(fields, ids);
    if (problem) {
      setTError(problem);
      return;
    }
    // 구간 아래에 넣을 때 보기 좋게 한 단계 더 들여쓴다.
    onInsert(`    ${ganttTaskLine(fields)}`);
    setName("");
    setId("");
    setTError("");
  };

  return (
    <div className={styles.palette}>
      <form className={styles.section} onSubmit={applyTitle}>
        <Title guide={GANTT_GUIDES.title}>제목</Title>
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

      <div className={styles.section}>
        <Title guide={GANTT_GUIDES.weekends}>주말 제외</Title>
        <OptionGroup
          label="주말 제외"
          options={GANTT_WEEKENDS}
          value={excludesWeekends(model) ? "exclude" : "include"}
          onChange={(k) => onReplaceCode(setGanttWeekends(code, model, k === "exclude"))}
        />
      </div>

      <form className={styles.section} onSubmit={addSection}>
        <Title guide={GANTT_GUIDES.section}>구간 추가</Title>
        <label className={styles.field}>
          <span>
            구간 이름<span className={styles.required}>*</span>
          </span>
          <input value={section} required placeholder="예: 개발" onChange={(e) => setSection(e.target.value)} />
        </label>
        {sError && <div className={styles.error}>{sError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`}>{sectionLine(section || "구간")}</span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>

      <form className={styles.section} onSubmit={addTask}>
        <Title guide={GANTT_GUIDES.task}>작업 추가</Title>
        <div className={styles.row}>
          <label className={styles.field}>
            <span>
              작업 이름<span className={styles.required}>*</span>
            </span>
            <input value={name} required placeholder="예: API 개발" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className={styles.field}>
            id
            <input value={id} placeholder="예: api" onChange={(e) => setId(e.target.value)} />
          </label>
        </div>
        <div className={styles.field}>
          상태
          <OptionGroup label="상태" options={GANTT_STATUSES} value={status} onChange={setStatus} />
        </div>
        <div className={styles.field}>
          표시
          <OptionGroup label="표시" options={GANTT_MARKS} value={mark} onChange={setMark} />
        </div>
        <div className={styles.field}>
          시작
          <OptionGroup
            label="시작"
            options={GANTT_STARTS}
            value={mode}
            onChange={setStartMode}
            disabledKeys={[...(model.tasks.length ? [] : (["prev"] as StartMode[])), ...(withId.length ? [] : (["after"] as StartMode[]))]}
          />
        </div>
        <div className={styles.row}>
          {mode === "date" && (
            <label className={styles.field}>
              <span>
                시작 날짜<span className={styles.required}>*</span>
              </span>
              <input
                type={datePicker ? "date" : "text"}
                value={date}
                required
                placeholder={datePicker ? undefined : model.dateFormat}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          )}
          {mode === "after" && (
            <label className={styles.field}>
              이 작업이 끝나면
              <select value={afterTarget} onChange={(e) => setAfter(e.target.value)}>
                {withId.map((t) => (
                  <option key={t.id} value={t.id}>
                    {`${t.name} (${t.id})`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.field}>
            <span>
              기간 (일)<span className={styles.required}>*</span>
            </span>
            <input type="number" min={0} value={days} required onChange={(e) => setDays(e.target.value)} />
          </label>
        </div>
        {!model.tasks.length && <p className={styles.hint}>첫 작업은 시작 날짜를 정해야 합니다.</p>}
        {model.tasks.length > 0 && !withId.length && <p className={styles.hint}>다른 작업 뒤에 시작하려면 먼저 그 작업에 id를 적어 주세요.</p>}
        {tError && <div className={styles.error}>{tError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`}>{ganttTaskLine({ ...fields, name: name || "작업" })}</span>
          <button type="submit" className="btn">
            추가
          </button>
        </div>
      </form>
    </div>
  );
}
