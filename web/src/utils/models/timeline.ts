import { insertLineAfter, isCommentOrBlank, oneLine, removeLines, replaceLine, replaceRange, splitLines } from "./common";
import type { Line } from "./common";

export type TimelineItemKind = "section" | "period" | "event";

/** 미리보기에 나오는 순서(구간 → 시점 → 사건)대로 모은 항목 */
export interface TimelineItem {
  kind: TimelineItemKind;
  text: string;
  start: number;
  end: number;
  line: Line;
}

export interface TimelineModel {
  title: { line: Line; text: string } | null;
  items: TimelineItem[];
}

export function parseTimeline(code: string): TimelineModel {
  const items: TimelineItem[] = [];
  let title: TimelineModel["title"] = null;

  const push = (kind: TimelineItemKind, line: Line, from: number, raw: string) => {
    const lead = raw.length - raw.trimStart().length;
    const text = raw.trim();
    const start = line.start + from + lead;
    items.push({ kind, text, start, end: start + text.length, line });
  };

  for (const line of splitLines(code)) {
    const t = line.text;
    if (isCommentOrBlank(t) || /^\s*timeline\b/.test(t)) continue;
    const tm = /^(\s*title\s+)(.*)$/.exec(t);
    if (tm) {
      title = { line, text: tm[2].trim() };
      continue;
    }
    const sm = /^(\s*section\s+)(.*)$/.exec(t);
    if (sm) {
      push("section", line, sm[1].length, sm[2]);
      continue;
    }
    // "시점 : 사건 : 사건" 또는 이어지는 ": 사건"
    const parts = t.split(":");
    let offset = 0;
    parts.forEach((part, i) => {
      if (i === 0) {
        if (part.trim()) push("period", line, 0, part);
      } else {
        push("event", line, offset, part);
      }
      offset += part.length + 1;
    });
  }
  return { title, items };
}

/** 사건/시점 텍스트에는 ':' 를 쓸 수 없다. */
function clean(text: string): string {
  return oneLine(text).replace(/:/g, " ");
}

export function setTimelineItem(code: string, item: TimelineItem, text: string): string {
  return replaceRange(code, item.start, item.end, clean(text));
}

export function setTimelineTitle(code: string, model: TimelineModel, title: string): string {
  const t = oneLine(title);
  if (model.title) {
    if (!t) return replaceRange(code, model.title.line.start, Math.min(code.length, model.title.line.end + 1), "");
    return replaceLine(code, model.title.line, `${model.title.line.indent}title ${t}`);
  }
  if (!t) return code;
  const header = splitLines(code).find((l) => /^\s*timeline\b/.test(l.text)) ?? null;
  return insertLineAfter(code, header, `    title ${t}`);
}

/** 시점 줄 끝에 사건을 덧붙인다. */
export function addEventToPeriod(code: string, period: TimelineItem, event: string): string {
  return replaceRange(code, period.line.end, period.line.end, ` : ${clean(event)}`);
}

export function periodLine(period: string, events: string[]): string {
  const ev = events.map(clean).filter(Boolean);
  return `${clean(period)}${ev.map((e) => ` : ${e}`).join("")}`;
}

export { clean as cleanTimelineText };

/**
 * 항목을 지운다.
 * - 구간: section 줄만 지운다 (안의 시점은 남는다)
 * - 시점: 시점 줄과 바로 뒤에 ": 사건" 으로 이어지는 줄
 * - 사건: 앞의 ':' 부터 사건 끝까지. 사건만 있던 줄이면 줄째 지운다
 */
export function deleteTimelineItem(code: string, item: TimelineItem): string {
  if (item.kind === "section") return removeLines(code, [item.line.index]);
  if (item.kind === "period") {
    const lines = splitLines(code);
    const idx = [item.line.index];
    for (let i = item.line.index + 1; i < lines.length && /^\s*:/.test(lines[i].text); i++) idx.push(i);
    return removeLines(code, idx);
  }
  let from = code.lastIndexOf(":", item.start - 1);
  while (from > item.line.start && /[ \t]/.test(code[from - 1])) from--;
  const next = replaceRange(code, from, item.end, "");
  const line = splitLines(next)[item.line.index];
  return line && !line.text.trim() ? removeLines(next, [line.index]) : next;
}
