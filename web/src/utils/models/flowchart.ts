import { FLOW_LINKS, FLOW_SHAPES } from "../../components/palette/guides";
import type { FlowShapeKey } from "../../components/palette/guides";
import { quote } from "../mermaidCode";
import { insertLineAfter, isCommentOrBlank, oneLine, replaceRange, rewriteLines, splitLines, unquote } from "./common";

/**
 * flowchart 코드에서 노드와 연결의 위치를 찾는다.
 * Mermaid 문법 전체가 아니라 이 앱이 만드는 형태와 흔히 쓰는 형태를 다룬다:
 *   A["텍스트"], A --> B, A -->|라벨| B, A -- 라벨 --> B, A --> B --> C, A & B --> C
 */

export interface FlowNodeOcc {
  id: string;
  idEnd: number;
  /** 도형 부분([...] 등)의 범위. 없으면 undefined */
  shapeStart?: number;
  shapeEnd?: number;
  open?: string;
  close?: string;
  label?: string;
}

export interface FlowNode {
  id: string;
  /** 도형이 적힌 첫 위치. 없으면 첫 등장 위치 */
  def: FlowNodeOcc;
  label: string;
  shapeKey: FlowShapeKey | null;
}

export type FlowLinkKey = "solid" | "dotted" | "thick" | "open";

export interface FlowEdge {
  from: string;
  to: string;
  arrow: string;
  linkKey: FlowLinkKey | null;
  label: string;
  /** 연결 기호 + 라벨의 범위 */
  start: number;
  end: number;
  /** A & B --> C 처럼 같은 기호를 공유하는 연결이 있으면 true */
  shared: boolean;
}

export interface FlowModel {
  nodes: Map<string, FlowNode>;
  edges: FlowEdge[];
}

const OPENS = ["(((", "([", "[[", "[(", "((", "{{", "[/", "[\\", "[", "(", "{", ">"];
const CLOSES: Record<string, string[]> = {
  "(((": [")))"],
  "([": ["])"],
  "[[": ["]]"],
  "[(": [")]"],
  "((": ["))"],
  "{{": ["}}"],
  "[/": ["/]", "\\]"],
  "[\\": ["\\]", "/]"],
  "[": ["]"],
  "(": [")"],
  "{": ["}"],
  ">": ["]"],
};

const SKIP_LINE = /^\s*(flowchart|graph|subgraph|end|direction|style|classDef|class|linkStyle|click)\b/;
const ID_RE = /[\p{L}\p{N}_]+/uy;

function shapeKeyOf(open?: string, close?: string): FlowShapeKey | null {
  if (!open) return null;
  return FLOW_SHAPES.find((s) => s.open === open && s.close === close)?.key ?? null;
}

export function linkKeyOf(arrow: string): FlowLinkKey | null {
  const a = arrow.replace(/^</, "");
  if (/[xo]$/.test(a) || arrow.startsWith("<")) return null;
  if (a.includes(".")) return a.endsWith(">") ? "dotted" : null;
  if (a.startsWith("=")) return a.endsWith(">") ? "thick" : null;
  if (a.endsWith(">")) return "solid";
  return "open";
}

class Scanner {
  constructor(
    readonly text: string,
    readonly base: number,
    public pos = 0,
  ) {}

  ws() {
    while (this.pos < this.text.length && /\s/.test(this.text[this.pos])) this.pos++;
  }

  startsWith(s: string) {
    return this.text.startsWith(s, this.pos);
  }

  node(): FlowNodeOcc | null {
    ID_RE.lastIndex = this.pos;
    const m = ID_RE.exec(this.text);
    if (!m) return null;
    const occ: FlowNodeOcc = { id: m[0], idEnd: this.base + this.pos + m[0].length };
    this.pos += m[0].length;

    // 새 도형 문법 A@{ shape: ... } 은 위치만 건너뛴다.
    if (this.startsWith("@{")) {
      const close = this.text.indexOf("}", this.pos);
      this.pos = close === -1 ? this.text.length : close + 1;
      return occ;
    }

    const open = OPENS.find((o) => this.startsWith(o));
    if (open) {
      const shapeStart = this.pos;
      let p = this.pos + open.length;
      let label: string | undefined;
      let close: string | undefined;
      const rest = this.text.slice(p);
      const qm = /^\s*"([^"]*)"\s*/.exec(rest);
      if (qm) {
        const after = p + qm[0].length;
        close = CLOSES[open].find((c) => this.text.startsWith(c, after));
        if (close) {
          label = qm[1].replace(/#quot;/g, '"');
          p = after;
        }
      }
      if (!close) {
        let best = -1;
        for (const c of CLOSES[open]) {
          const i = this.text.indexOf(c, p);
          if (i !== -1 && (best === -1 || i < best)) {
            best = i;
            close = c;
          }
        }
        if (best === -1 || !close) return occ; // 닫는 기호가 없으면 도형으로 보지 않는다.
        label = this.text.slice(p, best).trim();
        p = best;
      }
      this.pos = p + close.length;
      Object.assign(occ, {
        shapeStart: this.base + shapeStart,
        shapeEnd: this.base + this.pos,
        open,
        close,
        label,
      });
    }
    // 스타일 클래스 (A:::cls)
    const cls = /^:::[\w-]+/.exec(this.text.slice(this.pos));
    if (cls) this.pos += cls[0].length;
    return occ;
  }

  group(): FlowNodeOcc[] | null {
    const first = this.node();
    if (!first) return null;
    const nodes = [first];
    for (;;) {
      const save = this.pos;
      this.ws();
      if (!this.startsWith("&")) {
        this.pos = save;
        break;
      }
      this.pos++;
      this.ws();
      const n = this.node();
      if (!n) {
        this.pos = save;
        break;
      }
      nodes.push(n);
    }
    return nodes;
  }

  link(): { arrow: string; label: string; start: number; end: number } | null {
    const save = this.pos;
    this.ws();
    const start = this.pos;
    const rest = this.text.slice(this.pos);

    // 가운데 텍스트 형태: A -- 텍스트 --> B, A -. 텍스트 .-> B, A == 텍스트 ==> B
    const mid = /^(--|-\.|==)\s+(?![-.=>])/.exec(rest);
    if (mid) {
      const closeRe = mid[1] === "--" ? /\s(-{2,}[>xo]?)(?=\s|$)/ : mid[1] === "==" ? /\s(={2,}[>xo=]?)(?=\s|$)/ : /\s(\.-+[>xo]?)(?=\s|$)/;
      const cm = closeRe.exec(rest.slice(mid[0].length));
      if (cm) {
        const textEnd = mid[0].length + cm.index;
        const label = rest.slice(mid[0].length, textEnd).trim();
        const arrow = mid[1] === "-." ? `-${cm[1]}` : cm[1].length === 2 && mid[1] === "--" ? "---" : cm[1];
        this.pos += textEnd + cm[0].length;
        return { arrow, label: unquote(label), start: this.base + start, end: this.base + this.pos };
      }
    }

    const m = /^(<?)(-{2,}|={2,}|-\.+-)([>xo]?)/.exec(rest);
    if (!m) {
      this.pos = save;
      return null;
    }
    let arrow = m[0];
    // x/o 끝 기호는 뒤가 공백이나 | 일 때만 화살표로 본다 (A --xray 같은 경우 방지)
    if ((m[3] === "x" || m[3] === "o") && rest.length > m[0].length && !/[\s|]/.test(rest[m[0].length])) {
      arrow = m[1] + m[2];
    }
    if (arrow === "--" || arrow === "==") {
      this.pos = save;
      return null;
    }
    this.pos += arrow.length;
    let label = "";
    const lm = /^\s*\|([^|]*)\|/.exec(this.text.slice(this.pos));
    if (lm) {
      label = unquote(lm[1]);
      this.pos += lm[0].length;
    }
    return { arrow, label, start: this.base + start, end: this.base + this.pos };
  }
}

export function parseFlowchart(code: string): FlowModel {
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  const see = (occ: FlowNodeOcc) => {
    const cur = nodes.get(occ.id);
    if (!cur) {
      nodes.set(occ.id, { id: occ.id, def: occ, label: occ.label ?? occ.id, shapeKey: shapeKeyOf(occ.open, occ.close) });
    } else if (cur.def.shapeStart === undefined && occ.shapeStart !== undefined) {
      nodes.set(occ.id, { id: occ.id, def: occ, label: occ.label ?? occ.id, shapeKey: shapeKeyOf(occ.open, occ.close) });
    }
  };

  for (const line of splitLines(code)) {
    if (isCommentOrBlank(line.text) || SKIP_LINE.test(line.text)) continue;
    const sc = new Scanner(line.text, line.start);
    for (;;) {
      sc.ws();
      let left = sc.group();
      if (!left) break;
      left.forEach(see);
      for (;;) {
        const link = sc.link();
        if (!link) break;
        sc.ws();
        const right = sc.group();
        if (!right) break;
        right.forEach(see);
        const shared = left.length * right.length > 1;
        for (const a of left) {
          for (const b of right) {
            edges.push({ from: a.id, to: b.id, arrow: link.arrow, linkKey: linkKeyOf(link.arrow), label: link.label, start: link.start, end: link.end, shared });
          }
        }
        left = right;
      }
      sc.ws();
      if (sc.startsWith(";")) {
        sc.pos++;
        continue;
      }
      break;
    }
  }
  return { nodes, edges };
}

export function setFlowNode(code: string, node: FlowNode, shapeKey: FlowShapeKey | null, label: string): string {
  const occ = node.def;
  const shape = FLOW_SHAPES.find((s) => s.key === shapeKey);
  const open = shape?.open ?? occ.open ?? "[";
  const close = shape?.close ?? occ.close ?? "]";
  const text = `${open}${quote(oneLine(label) || node.id)}${close}`;
  if (occ.shapeStart !== undefined && occ.shapeEnd !== undefined) {
    return replaceRange(code, occ.shapeStart, occ.shapeEnd, text);
  }
  return replaceRange(code, occ.idEnd, occ.idEnd, text);
}

export function setFlowEdge(code: string, edge: FlowEdge, linkKey: FlowLinkKey | null, label: string): string {
  const arrow = FLOW_LINKS.find((l) => l.key === linkKey)?.arrow ?? edge.arrow;
  const l = oneLine(label);
  return replaceRange(code, edge.start, edge.end, `${arrow}${l ? `|${quote(l)}|` : ""}`);
}

/** 두 노드를 실선 화살표로 잇는 줄을 맨 끝에 추가한다. */
export function connectFlow(code: string, from: string, to: string): string {
  return insertLineAfter(code, null, `    ${from} --> ${to}`);
}

/** 한 줄(문장)이 노드 하나만 적힌 것이면 그 노드. 예: A, A["텍스트"], A; */
function soloNode(text: string): FlowNodeOcc | null {
  const sc = new Scanner(text, 0);
  sc.ws();
  const g = sc.group();
  if (!g || g.length !== 1) return null;
  sc.ws();
  if (sc.startsWith(";")) {
    sc.pos++;
    sc.ws();
  }
  return sc.pos === text.length ? g[0] : null;
}

/**
 * 연결 하나를 지운다. 연결 기호 앞뒤로 줄을 나눠서 양쪽 노드(도형/텍스트 포함)는 남긴다.
 *   A --> B --> C 에서 A --> B 를 지우면 → A / B --> C
 * & 로 묶인 연결은 하나만 지울 수 없으므로 null.
 */
export function deleteFlowEdge(code: string, edge: FlowEdge): string | null {
  if (edge.shared) return null;
  const line = splitLines(code).find((l) => edge.start >= l.start && edge.end <= l.end);
  if (!line) return null;
  const left = line.text.slice(0, edge.start - line.start).trimEnd();
  const right = line.text.slice(edge.end - line.start).trim();
  const parts = [left.trim() ? left : "", right ? `${line.indent}${right}` : ""].filter(Boolean);
  // 이름만 남은 쪽은 그 노드가 다른 곳에도 있으면 필요 없으므로 지운다.
  const kept = parts.filter((part, i) => {
    const occ = soloNode(part);
    if (!occ || occ.shapeStart !== undefined) return true;
    const without = rewriteLines(code, new Map([[line.index, parts.filter((_, j) => j !== i)]]));
    return !parseFlowchart(without).nodes.has(occ.id);
  });
  return rewriteLines(code, new Map([[line.index, kept]]));
}

/** 노드와 그 노드에 이어진 연결, style/click/class 지정을 지운다. 다 지울 수 없으면 null. */
export function deleteFlowNode(code: string, id: string): string | null {
  let out = code;
  for (;;) {
    const edge = parseFlowchart(out).edges.find((e) => e.from === id || e.to === id);
    if (!edge) break;
    const next = deleteFlowEdge(out, edge);
    if (next === null) return null;
    out = next;
  }
  const styleRe = new RegExp(String.raw`^\s*(?:style|click)\s+${id}(?![\p{L}\p{N}_])`, "u");
  const classRe = /^(\s*)class\s+(\S+)\s+(\S+?)\s*;?\s*$/;
  const edits = new Map<number, string[]>();
  for (const line of splitLines(out)) {
    if (soloNode(line.text)?.id === id || styleRe.test(line.text)) {
      edits.set(line.index, []);
      continue;
    }
    const cm = classRe.exec(line.text);
    if (cm) {
      const ids = cm[2].split(",");
      if (!ids.includes(id)) continue;
      const rest = ids.filter((x) => x !== id);
      edits.set(line.index, rest.length ? [`${cm[1]}class ${rest.join(",")} ${cm[3]}`] : []);
    }
  }
  out = rewriteLines(out, edits);
  return parseFlowchart(out).nodes.has(id) ? null : out;
}
