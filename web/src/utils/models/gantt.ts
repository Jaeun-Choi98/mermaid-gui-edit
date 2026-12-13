import { insertLineAfter, isCommentOrBlank, oneLine, removeLines, replaceLine, rewriteLines, splitLines } from "./common";
import type { Line } from "./common";

/**
 * gantt 코드에서 구간(section)과 작업을 찾는다.
 * 작업 줄: "이름 :[상태,] [id,] [시작,] 끝"
 *  - 값이 1개: 끝(기간/날짜). 시작은 바로 앞 작업이 끝난 때
 *  - 값이 2개: 시작, 끝
 *  - 값이 3개: id, 시작, 끝
 * 미리보기에도 작업이 코드 순서대로 그려진다.
 */

export type GanttStatus = "" | "done" | "active";

export interface GanttTask {
  line: Line;
  /** 속한 구간 이름. 첫 section 앞의 작업이면 null */
  section: string | null;
  name: string;
  status: GanttStatus;
  crit: boolean;
  milestone: boolean;
  /** 직접 지정한 id. 없으면 빈 문자열 */
  id: string;
  /** 시작: 날짜 또는 "after id". 비어 있으면 바로 앞 작업 뒤 */
  start: string;
  /** 끝: 기간(예: 3d) 또는 날짜, "until id" */
  end: string;
}

export interface GanttSection {
  line: Line;
  name: string;
}

export interface GanttModel {
  header: Line | null;
  title: { line: Line; text: string } | null;
  /** dateFormat (없으면 YYYY-MM-DD) */
  dateFormat: string;
  /** excludes 줄 */
  excludes: { line: Line; value: string } | null;
  sections: GanttSection[];
  tasks: GanttTask[];
}

export const GANTT_DEFAULT_DATE_FORMAT = "YYYY-MM-DD";
/** 작업 id: after/until 에서 찾을 수 있게 영문, 숫자, _, - 만 */
export const GANTT_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

const HEADER = /^\s*gantt\b/;
const KEYWORD =
  /^\s*(?:title|dateFormat|axisFormat|tickInterval|excludes|includes|todayMarker|weekday|weekend|inclusiveEndDates|topAxis|displayMode|accTitle|accDescr|click)\b/;
const TITLE = /^(\s*title\s+)(.*)$/;
const DATE_FORMAT = /^\s*dateFormat\s+(.+)$/;
const EXCLUDES = /^\s*excludes\s+(.+)$/;
const SECTION = /^(\s*section\s+)(.*)$/;
const TASK = /^\s*([^:]+?)\s*:(.*)$/;
const TAGS = new Set(["done", "active", "crit", "milestone"]);

function parseTask(line: Line, section: string | null, name: string, rest: string): GanttTask {
  const parts = rest.split(",").map((p) => p.trim());
  let status: GanttStatus = "";
  let crit = false;
  let milestone = false;
  while (parts.length && TAGS.has(parts[0])) {
    const tag = parts.shift();
    if (tag === "done" || tag === "active") status = tag;
    else if (tag === "crit") crit = true;
    else milestone = true;
  }
  let id = "";
  let start = "";
  let end = "";
  if (parts.length === 1) end = parts[0];
  else if (parts.length === 2) [start, end] = parts;
  else if (parts.length >= 3) [id, start, end] = parts;
  return { line, section, name, status, crit, milestone, id, start, end };
}

export function parseGantt(code: string): GanttModel {
  const model: GanttModel = { header: null, title: null, dateFormat: GANTT_DEFAULT_DATE_FORMAT, excludes: null, sections: [], tasks: [] };
  let section: string | null = null;
  for (const line of splitLines(code)) {
    const t = line.text;
    if (isCommentOrBlank(t)) continue;
    if (!model.header && HEADER.test(t)) {
      model.header = line;
      continue;
    }
    let m = TITLE.exec(t);
    if (m) {
      model.title = { line, text: m[2].trim() };
      continue;
    }
    m = DATE_FORMAT.exec(t);
    if (m) {
      model.dateFormat = m[1].trim();
      continue;
    }
    m = EXCLUDES.exec(t);
    if (m) {
      model.excludes = { line, value: m[1].trim() };
      continue;
    }
    if (KEYWORD.test(t)) continue;
    m = SECTION.exec(t);
    if (m) {
      section = m[2].trim();
      model.sections.push({ line, name: section });
      continue;
    }
    m = TASK.exec(t);
    if (m) model.tasks.push(parseTask(line, section, m[1].trim(), m[2]));
  }
  return model;
}

/** 이름에는 ':' 와 줄바꿈을 쓸 수 없다. 앞에 '#' 이 오면 주석으로 읽히므로 뺀다. */
export function cleanGanttName(text: string): string {
  return oneLine(text).replace(/:/g, " ").replace(/^[#%]+/, "").trim();
}

function cleanValue(text: string): string {
  return oneLine(text).replace(/[,:]/g, " ").trim();
}

export interface GanttTaskFields {
  name: string;
  status: GanttStatus;
  crit: boolean;
  milestone: boolean;
  id: string;
  start: string;
  end: string;
}

/** id 를 쓰려면 시작도 있어야 한다 (값이 2개면 시작, 끝으로 읽히므로). */
export function ganttTaskProblem(f: GanttTaskFields, ids: Set<string>): string {
  if (!cleanGanttName(f.name)) return "작업 이름을 입력해 주세요.";
  const id = f.id.trim();
  if (id && !GANTT_ID_PATTERN.test(id)) return "id에는 영문, 숫자, _, -만 쓸 수 있습니다.";
  if (id && ids.has(id)) return "이미 있는 작업 id입니다.";
  if (!cleanValue(f.end)) return "기간이나 끝나는 날짜를 입력해 주세요.";
  if (id && !cleanValue(f.start)) return "id를 지정하려면 시작을 날짜나 다른 작업 뒤로 정해 주세요.";
  return "";
}

export function ganttTaskLine(f: GanttTaskFields): string {
  const tags = [f.status, f.crit ? "crit" : "", f.milestone ? "milestone" : ""].filter(Boolean);
  const start = cleanValue(f.start);
  const id = start ? f.id.trim() : "";
  const values = [...tags, id, start, cleanValue(f.end)].filter(Boolean);
  return `${cleanGanttName(f.name)} :${values.join(", ")}`;
}

export function fieldsOf(t: GanttTask): GanttTaskFields {
  return { name: t.name, status: t.status, crit: t.crit, milestone: t.milestone, id: t.id, start: t.start, end: t.end };
}

/** 다른 작업의 after / until 에서 id 를 찾는다. */
function refersTo(t: GanttTask, id: string): boolean {
  const ids = (v: string, key: string) => new RegExp(String.raw`^${key}\s+(.+)$`).exec(v)?.[1].split(/\s+/) ?? [];
  return ids(t.start, "after").includes(id) || ids(t.end, "until").includes(id);
}

function renameRef(value: string, key: string, from: string, to: string): string {
  const m = new RegExp(String.raw`^${key}\s+(.+)$`).exec(value);
  if (!m) return value;
  return `${key} ${m[1]
    .split(/\s+/)
    .map((x) => (x === from ? to : x))
    .join(" ")}`;
}

/** 작업을 고친다. id 가 바뀌면 그 id 를 가리키는 after / until 도 함께 바꾼다. */
export function setGanttTask(code: string, model: GanttModel, task: GanttTask, f: GanttTaskFields): string {
  const edits = new Map<number, string[]>([[task.line.index, [`${task.line.indent}${ganttTaskLine(f)}`]]]);
  const from = task.id;
  const to = f.id.trim();
  if (from && to && from !== to) {
    for (const o of model.tasks) {
      if (o === task || !refersTo(o, from)) continue;
      const next = { ...fieldsOf(o), start: renameRef(o.start, "after", from, to), end: renameRef(o.end, "until", from, to) };
      edits.set(o.line.index, [`${o.line.indent}${ganttTaskLine(next)}`]);
    }
  }
  return rewriteLines(code, edits);
}

/** 이 작업들의 id 를 다른(남는) 작업이 가리키는지 */
function referencedFromOutside(model: GanttModel, removed: GanttTask[]): number {
  const ids = removed.map((t) => t.id).filter(Boolean);
  return model.tasks.filter((o) => !removed.includes(o) && ids.some((id) => refersTo(o, id))).length;
}

/** 작업을 지운다. 다른 작업이 이 작업 뒤(after)나 이 작업까지(until)로 잡혀 있으면 null */
export function deleteGanttTask(code: string, model: GanttModel, task: GanttTask): string | null {
  if (referencedFromOutside(model, [task])) return null;
  return removeLines(code, [task.line.index]);
}

/** 구간 이름이 같은 section 줄들 (Mermaid 는 같은 이름을 한 구간으로 그린다) */
function sectionLines(model: GanttModel, name: string): GanttSection[] {
  return model.sections.filter((s) => s.name === name);
}

export function renameGanttSection(code: string, model: GanttModel, name: string, to: string): string {
  const n = cleanGanttName(to);
  return rewriteLines(code, new Map(sectionLines(model, name).map((s) => [s.line.index, [`${s.line.indent}section ${n}`]])));
}

/** 구간과 그 안의 작업. 안의 작업을 구간 밖의 작업이 가리키면 null */
export function deleteGanttSection(code: string, model: GanttModel, name: string): string | null {
  const tasks = model.tasks.filter((t) => t.section === name);
  if (referencedFromOutside(model, tasks)) return null;
  return removeLines(code, [...sectionLines(model, name).map((s) => s.line.index), ...tasks.map((t) => t.line.index)]);
}

export function setGanttTitle(code: string, model: GanttModel, title: string): string {
  const t = oneLine(title);
  if (model.title) {
    if (!t) return removeLines(code, [model.title.line.index]);
    return replaceLine(code, model.title.line, `${model.title.line.indent}title ${t}`);
  }
  if (!t) return code;
  return insertLineAfter(code, model.header, `    title ${t}`);
}

/** 주말 제외 켜기/끄기. 다른 제외 날짜가 함께 적혀 있으면 weekends 만 넣고 뺀다. */
export function setGanttWeekends(code: string, model: GanttModel, on: boolean): string {
  const ex = model.excludes;
  const values = ex ? ex.value.split(/[\s,]+/).filter(Boolean) : [];
  const rest = values.filter((v) => v !== "weekends");
  const next = on ? ["weekends", ...rest] : rest;
  if (ex) {
    if (!next.length) return removeLines(code, [ex.line.index]);
    return replaceLine(code, ex.line, `${ex.line.indent}excludes ${next.join(" ")}`);
  }
  if (!on) return code;
  const after = splitLines(code).find((l) => DATE_FORMAT.test(l.text)) ?? model.title?.line ?? model.header;
  return insertLineAfter(code, after, "    excludes weekends");
}

export function excludesWeekends(model: GanttModel): boolean {
  return !!model.excludes?.value.split(/[\s,]+/).includes("weekends");
}

export function sectionLine(name: string): string {
  return `section ${cleanGanttName(name)}`;
}
