import { insertLineAfter, isCommentOrBlank, oneLine, replaceLine, replaceRange, rewriteLines, splitLines } from "./common";
import type { Line } from "./common";

export const START_END = "[*]";

export interface StateNode {
  id: string;
  /** 화면에 보이는 설명. 없으면 빈 문자열 */
  label: string;
  kind: "state" | "choice" | "fork" | "join" | "composite";
  /** 이 상태가 속한 복합 상태 (최상위면 null) */
  scope: string | null;
  /** 처음 등장한 줄 */
  first: Line;
  /** state "설명" as ID 줄과 설명 범위 */
  aliasRange: { start: number; end: number } | null;
  /** ID : 설명 줄 (첫 번째) */
  descLine: { line: Line; start: number; end: number } | null;
}

export interface StateTransition {
  line: Line;
  from: string;
  to: string;
  label: string;
  scope: string | null;
}

export interface StateScope {
  id: string;
  open: Line;
  close: Line | null;
}

export interface StateModel {
  states: Map<string, StateNode>;
  transitions: StateTransition[];
  scopes: Map<string, StateScope>;
}

const ID = String.raw`[\p{L}\p{N}_.]+`;
const END = String.raw`\[\*\]|${ID}`;
const TRANSITION = new RegExp(String.raw`^\s*(${END})\s*-->\s*(${END})\s*(?::\s*(.*?))?\s*$`, "u");
const ALIAS = new RegExp(String.raw`^\s*state\s+"([^"]*)"\s+as\s+(${ID})\s*(\{)?\s*$`, "u");
const COMPOSITE = new RegExp(String.raw`^\s*state\s+(${ID})\s*\{\s*$`, "u");
const SPECIAL = new RegExp(String.raw`^\s*state\s+(${ID})\s*<<(choice|fork|join)>>\s*$`, "u");
const DESC = new RegExp(String.raw`^\s*(${ID})\s*:\s*(.*?)\s*$`, "u");
const SKIP = /^\s*(?:(?:stateDiagram(?:-v2)?|direction|classDef|class|style|note|end note)\b|--\s*$)/;

export function parseState(code: string): StateModel {
  const states = new Map<string, StateNode>();
  const transitions: StateTransition[] = [];
  const scopes = new Map<string, StateScope>();
  const stack: string[] = [];
  let inNote = false;

  const see = (id: string, line: Line): StateNode | null => {
    if (id === START_END) return null;
    let s = states.get(id);
    if (!s) {
      s = { id, label: "", kind: "state", scope: stack.at(-1) ?? null, first: line, aliasRange: null, descLine: null };
      states.set(id, s);
    }
    return s;
  };

  for (const line of splitLines(code)) {
    const text = line.text;
    if (isCommentOrBlank(text)) continue;
    if (inNote) {
      if (/^\s*end note\s*$/.test(text)) inNote = false;
      continue;
    }
    if (/^\s*note\s/.test(text) && !text.includes(":")) {
      inNote = true;
      continue;
    }
    if (/^\s*\}\s*$/.test(text)) {
      const id = stack.pop();
      if (id) {
        const sc = scopes.get(id);
        if (sc) sc.close = line;
      }
      continue;
    }
    let m = TRANSITION.exec(text);
    if (m) {
      see(m[1], line);
      see(m[2], line);
      transitions.push({ line, from: m[1], to: m[2], label: m[3] ?? "", scope: stack.at(-1) ?? null });
      continue;
    }
    m = ALIAS.exec(text);
    if (m) {
      const s = see(m[2], line)!;
      const qStart = line.start + text.indexOf('"') + 1;
      s.label = m[1];
      s.aliasRange = { start: qStart, end: qStart + m[1].length };
      if (m[3]) {
        s.kind = "composite";
        scopes.set(m[2], { id: m[2], open: line, close: null });
        stack.push(m[2]);
      }
      continue;
    }
    m = COMPOSITE.exec(text);
    if (m) {
      const s = see(m[1], line)!;
      s.kind = "composite";
      scopes.set(m[1], { id: m[1], open: line, close: null });
      stack.push(m[1]);
      continue;
    }
    m = SPECIAL.exec(text);
    if (m) {
      see(m[1], line)!.kind = m[2] as "choice" | "fork" | "join";
      continue;
    }
    if (SKIP.test(text)) continue;
    m = DESC.exec(text);
    if (m) {
      const s = see(m[1], line)!;
      if (!s.descLine) {
        const start = line.start + text.lastIndexOf(m[2]);
        s.descLine = { line, start, end: start + m[2].length };
        if (!s.aliasRange) s.label = m[2];
      }
      continue;
    }
    const bare = new RegExp(String.raw`^\s*(${ID})\s*$`, "u").exec(text);
    if (bare) see(bare[1], line);
  }
  return { states, transitions, scopes };
}

export function setStateLabel(code: string, s: StateNode, label: string): string {
  const l = oneLine(label);
  if (s.aliasRange) return replaceRange(code, s.aliasRange.start, s.aliasRange.end, l.replace(/"/g, "'"));
  if (s.descLine) {
    if (!l) {
      // 설명을 지우면 설명 줄을 없앤다 (다음 줄바꿈까지).
      return replaceRange(code, s.descLine.line.start, Math.min(code.length, s.descLine.line.end + 1), "");
    }
    return replaceRange(code, s.descLine.start, s.descLine.end, l);
  }
  if (!l) return code;
  return insertLineAfter(code, s.first, `${s.first.indent}${s.id} : ${l}`);
}

export function setTransitionLabel(code: string, t: StateTransition, label: string): string {
  const l = oneLine(label);
  return replaceLine(code, t.line, `${t.line.indent}${t.from} --> ${t.to}${l ? ` : ${l}` : ""}`);
}

/**
 * from → to 전이를 추가한다.
 * fromScope/toScope 는 [*] 가 어느 복합 상태의 시작/종료인지 나타낸다 (null 이면 최상위).
 * 일반 상태는 그 상태가 속한 복합 상태 안에 넣는다.
 */
export function connectState(
  code: string,
  model: StateModel,
  from: { id: string; scope?: string | null },
  to: { id: string; scope?: string | null },
): string {
  const scopeOf = (n: { id: string; scope?: string | null }) =>
    n.id === START_END ? (n.scope ?? null) : (model.states.get(n.id)?.scope ?? null);
  const scope = from.id === START_END ? scopeOf(to) ?? scopeOf(from) : scopeOf(from);
  const text = `${from.id} --> ${to.id}`;
  const sc = scope ? model.scopes.get(scope) : null;
  if (sc?.close) {
    const indent = `${sc.open.indent}    `;
    return replaceRange(code, sc.close.start, sc.close.start, `${indent}${text}\n`);
  }
  return insertLineAfter(code, null, `    ${text}`);
}

/**
 * 줄들을 지운다. 그 때문에 코드에서 사라지는 상태(drop 제외)는 지운 줄 자리에 이름만 남겨서,
 * 전이를 지워도 상태는 그대로 있게 한다.
 */
function removeStateLines(code: string, model: StateModel, idx: Set<number>, drop: Set<string>): string {
  const edits = new Map<number, string[]>();
  for (const i of idx) edits.set(i, []);
  const after = parseState(rewriteLines(code, edits));
  for (const st of model.states.values()) {
    if (drop.has(st.id) || after.states.has(st.id)) continue;
    edits.get(st.first.index)?.push(`${st.first.indent}${st.id}`);
  }
  return rewriteLines(code, edits);
}

export function deleteTransition(code: string, model: StateModel, t: StateTransition): string {
  return removeStateLines(code, model, new Set([t.line.index]), new Set());
}

/**
 * 상태를 지운다: 이 상태가 나오는 전이, 설명/선언 줄, 노트.
 * 복합 상태면 { } 블록 전체와 안의 상태도 함께 지운다.
 */
export function deleteState(code: string, model: StateModel, id: string): string | null {
  const st = model.states.get(id);
  if (!st) return null;
  const idx = new Set<number>();
  const drop = new Set([id]);
  const sc = model.scopes.get(id);
  if (sc) {
    const end = sc.close?.index ?? sc.open.index;
    for (let i = sc.open.index; i <= end; i++) idx.add(i);
    for (const inner of model.states.values()) {
      if (inner.first.index > sc.open.index && inner.first.index <= end) drop.add(inner.id);
    }
  }
  for (const t of model.transitions) {
    if (drop.has(t.from) || drop.has(t.to)) idx.add(t.line.index);
  }
  const mentions = (re: RegExp, text: string) => {
    const m = re.exec(text);
    return !!m && drop.has(m[1]);
  };
  const NOTE = new RegExp(String.raw`^\s*note\s+(?:left|right)\s+of\s+(${ID})`, "u");
  const STYLE = new RegExp(String.raw`^\s*(?:class|style)\s+(${ID})\s`, "u");
  const BARE = new RegExp(String.raw`^\s*(${ID})\s*$`, "u");
  const ALIAS_ID = new RegExp(String.raw`^\s*state\s+"[^"]*"\s+as\s+(${ID})`, "u");
  let noteBlock = false;
  for (const line of splitLines(code)) {
    const text = line.text;
    if (noteBlock) {
      idx.add(line.index);
      if (/^\s*end note\s*$/.test(text)) noteBlock = false;
      continue;
    }
    if (mentions(NOTE, text)) {
      idx.add(line.index);
      if (!text.includes(":")) noteBlock = true;
      continue;
    }
    if (TRANSITION.test(text)) continue;
    if (mentions(ALIAS_ID, text) || mentions(SPECIAL, text) || mentions(STYLE, text) || mentions(BARE, text) || mentions(DESC, text)) {
      idx.add(line.index);
    }
  }
  return removeStateLines(code, model, idx, drop);
}
