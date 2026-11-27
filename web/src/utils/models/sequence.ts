import { insertLineAfter, insertLineBefore, isCommentOrBlank, oneLine, removeLines, replaceLine, rewriteLines, splitLines } from "./common";
import type { Line } from "./common";

export interface SeqParticipant {
  id: string;
  type: "participant" | "actor";
  alias: string;
  /** participant/actor 선언 줄. 없으면 메시지에서만 쓰인 참여자 */
  decl: Line | null;
  /** 처음 등장한 줄 */
  first: Line;
}

export interface SeqMessage {
  line: Line;
  from: string;
  to: string;
  arrow: string;
  activation: "" | "+" | "-";
  text: string;
}

export interface SeqNote {
  line: Line;
  position: string;
  targets: string;
  text: string;
}

export interface SeqModel {
  participants: Map<string, SeqParticipant>;
  messages: SeqMessage[];
  notes: SeqNote[];
}

const ID = String.raw`[\p{L}\p{N}_]+`;
const ARROWS = ["<<-->>", "<<->>", "-->>", "->>", "--x", "-x", "--)", "-)", "-->", "->"];
const ARROW_RE = ARROWS.map((a) => a.replace(/[)(]/g, "\\$&")).join("|");

const DECL = new RegExp(String.raw`^\s*(participant|actor)\s+(${ID})(?:\s+as\s+(.+?))?\s*$`, "u");
const MSG = new RegExp(String.raw`^\s*(${ID})\s*(${ARROW_RE})([+-]?)\s*(${ID})\s*:(.*)$`, "u");
const NOTE = /^\s*[Nn]ote\s+(over|left of|right of)\s+([^:]+?)\s*:(.*)$/;

export function parseSequence(code: string): SeqModel {
  const participants = new Map<string, SeqParticipant>();
  const messages: SeqMessage[] = [];
  const notes: SeqNote[] = [];

  const see = (id: string, line: Line) => {
    if (!participants.has(id)) participants.set(id, { id, type: "participant", alias: "", decl: null, first: line });
  };

  for (const line of splitLines(code)) {
    if (isCommentOrBlank(line.text)) continue;
    let m = DECL.exec(line.text);
    if (m) {
      const cur = participants.get(m[2]);
      participants.set(m[2], {
        id: m[2],
        type: m[1] as "participant" | "actor",
        alias: m[3]?.trim() ?? "",
        decl: line,
        first: cur?.first ?? line,
      });
      continue;
    }
    m = MSG.exec(line.text);
    if (m) {
      see(m[1], line);
      see(m[4], line);
      messages.push({ line, from: m[1], arrow: m[2], activation: m[3] as "" | "+" | "-", to: m[4], text: m[5].trim() });
      continue;
    }
    m = NOTE.exec(line.text);
    if (m) {
      notes.push({ line, position: m[1], targets: m[2].trim(), text: m[3].trim() });
    }
  }
  return { participants, messages, notes };
}

export function setParticipant(code: string, p: SeqParticipant, type: "participant" | "actor", alias: string): string {
  const a = oneLine(alias);
  const text = `${type} ${p.id}${a ? ` as ${a}` : ""}`;
  if (p.decl) return replaceLine(code, p.decl, `${p.decl.indent}${text}`);
  // 선언이 없으면 처음 등장한 줄 앞에 넣어서 참여자 순서가 바뀌지 않게 한다.
  return insertLineBefore(code, p.first, `${p.first.indent}${text}`);
}

export function setMessage(code: string, msg: SeqMessage, arrow: string, activation: "" | "+" | "-", text: string): string {
  return replaceLine(code, msg.line, `${msg.line.indent}${msg.from}${arrow}${activation}${msg.to}: ${oneLine(text).replace(/;/g, " ")}`);
}

export function setNote(code: string, note: SeqNote, position: string, text: string): string {
  let targets = note.targets;
  // over 가 아니면 대상은 하나만 쓸 수 있다.
  if (position !== "over") targets = targets.split(",")[0].trim();
  return replaceLine(code, note.line, `${note.line.indent}Note ${position} ${targets}: ${oneLine(text).replace(/;/g, " ")}`);
}

export function connectSequence(code: string, from: string, to: string): string {
  return insertLineAfter(code, null, `    ${from}->>${to}: 메시지`);
}

/** 메시지나 노트처럼 한 줄짜리 요소를 지운다. */
export function deleteSeqLine(code: string, line: Line): string {
  return removeLines(code, [line.index]);
}

/**
 * 참여자를 지운다: 선언 줄, 이 참여자가 보내거나 받는 메시지, activate/deactivate 줄,
 * 이 참여자에 붙은 노트 (over A,B 노트는 대상에서만 뺀다).
 */
export function deleteParticipant(code: string, model: SeqModel, id: string): string {
  const edits = new Map<number, string[]>();
  const p = model.participants.get(id);
  if (p?.decl) edits.set(p.decl.index, []);
  for (const m of model.messages) {
    if (m.from === id || m.to === id) edits.set(m.line.index, []);
  }
  for (const n of model.notes) {
    const targets = n.targets.split(",").map((t) => t.trim());
    if (!targets.includes(id)) continue;
    const rest = targets.filter((t) => t !== id);
    edits.set(n.line.index, rest.length ? [`${n.line.indent}Note ${n.position} ${rest.join(",")}: ${n.text}`] : []);
  }
  const ctrl = new RegExp(String.raw`^\s*(?:activate|deactivate|destroy)\s+${id}\s*$`, "u");
  for (const line of splitLines(code)) {
    if (ctrl.test(line.text)) edits.set(line.index, []);
  }
  return rewriteLines(code, edits);
}
