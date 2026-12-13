import { useMemo } from "react";
import {
  cleanGanttName,
  deleteGanttSection,
  deleteGanttTask,
  fieldsOf,
  ganttTaskProblem,
  parseGantt,
  renameGanttSection,
  setGanttTask,
} from "../../utils/models/gantt";
import type { GanttTaskFields } from "../../utils/models/gantt";
import { GANTT_GUIDES, GANTT_MARKS, GANTT_STATUSES } from "../palette/guides";
import { OptionGroup } from "../palette/OptionGroup";
import { ApplyField, DeleteSection, Field, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

export function GanttInspector({ code, selection, onChange, onDelete }: InspectorProps) {
  const model = useMemo(() => parseGantt(code), [code]);

  if (selection.kind === "node") {
    const name = selection.id;
    if (!model.sections.some((s) => s.name === name)) return <NotFound />;
    const count = model.tasks.filter((t) => t.section === name).length;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind={GANTT_GUIDES.section.name} name={name} />
        <p className="muted">{`작업 ${count}개`}</p>
        <ApplyField
          label="구간 이름"
          value={name}
          required
          validate={(v) => (cleanGanttName(v) ? "" : "구간 이름을 입력해 주세요.")}
          onApply={(v) => onChange(renameGanttSection(code, model, name, v), { kind: "node", id: cleanGanttName(v) })}
        />
        <DeleteSection
          message={`"${name}" 구간과 그 안의 작업 ${count}개를 삭제합니다.`}
          next={deleteGanttSection(code, model, name)}
          unsupported="구간 밖의 작업이 이 구간의 작업 뒤에 시작하도록 되어 있어 코드에서 직접 삭제해 주세요."
          onDelete={onDelete}
        />
      </div>
    );
  }

  if (selection.kind !== "item") return <NotFound />;
  const task = model.tasks[selection.index];
  if (!task) return <NotFound />;
  const current = fieldsOf(task);
  const otherIds = new Set(model.tasks.filter((t) => t !== task).map((t) => t.id).filter(Boolean));
  const problemWith = (patch: Partial<GanttTaskFields>) => ganttTaskProblem({ ...current, ...patch }, otherIds);
  const apply = (patch: Partial<GanttTaskFields>) => onChange(setGanttTask(code, model, task, { ...current, ...patch }));

  return (
    <div className={styles.palette}>
      <InspectorTitle kind={GANTT_GUIDES.task.name} name={task.name} />
      <p className="muted">{task.section ? `구간: ${task.section}` : "구간 없음"}</p>
      <ApplyField label="작업 이름" value={task.name} required validate={(v) => problemWith({ name: v })} onApply={(v) => apply({ name: v })} />
      <ApplyField label="id" value={task.id} placeholder="비우면 id 없음" validate={(v) => problemWith({ id: v })} onApply={(v) => apply({ id: v.trim() })} />
      <Field label="상태">
        <OptionGroup
          label="상태"
          options={GANTT_STATUSES}
          value={task.status || "planned"}
          onChange={(k) => apply({ status: k === "planned" ? "" : k })}
        />
      </Field>
      <Field label="표시">
        <OptionGroup
          label="표시"
          options={GANTT_MARKS}
          value={task.milestone ? "milestone" : task.crit ? "crit" : "normal"}
          onChange={(k) => apply({ crit: k === "crit", milestone: k === "milestone" })}
        />
      </Field>
      <ApplyField
        label="시작"
        value={task.start}
        placeholder="비우면 앞 작업 뒤 · 예: 2026-01-05, after api"
        validate={(v) => problemWith({ start: v })}
        onApply={(v) => apply({ start: v })}
      />
      <ApplyField label="기간 또는 끝나는 날짜" value={task.end} required placeholder="예: 5d, 2026-01-10" validate={(v) => problemWith({ end: v })} onApply={(v) => apply({ end: v })} />
      <DeleteSection
        message={`"${task.name}" 작업을 삭제합니다.`}
        next={deleteGanttTask(code, model, task)}
        unsupported="다른 작업이 이 작업 뒤에 시작하도록 되어 있어 코드에서 직접 삭제해 주세요."
        onDelete={onDelete}
      />
    </div>
  );
}
