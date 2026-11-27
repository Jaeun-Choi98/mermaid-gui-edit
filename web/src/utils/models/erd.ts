import { ERD_CARDINALITIES } from "../../components/palette/guides";
import { quote } from "../mermaidCode";
import { insertLineAfter, isCommentOrBlank, oneLine, removeLines, replaceLine, replaceRange, splitLines, unquote } from "./common";
import type { Line } from "./common";

export type ErdKey = "PK" | "FK" | "UK";

export interface ErdAttribute {
  type: string;
  name: string;
  keys: ErdKey[];
  comment: string;
}

export interface ErdEntity {
  name: string;
  /** NAME { 줄. 속성 블록이 없으면 null */
  header: Line | null;
  /** } 줄 */
  footer: Line | null;
  attributes: ErdAttribute[];
}

export interface ErdRelation {
  line: Line;
  a: string;
  b: string;
  /** ERD_CARDINALITIES key */
  left: string | null;
  right: string | null;
  lineKey: "identifying" | "nonIdentifying";
  label: string;
}

export interface ErdModel {
  entities: Map<string, ErdEntity>;
  relations: ErdRelation[];
}

const N = String.raw`[\p{L}\p{N}_-]+`;
const REL = new RegExp(
  String.raw`^\s*(${N})\s+(\|o|\|\||\}o|\}\|)(--|\.\.)(o\||\|\||o\{|\|\{)\s+(${N})\s*(?::\s*(.*?))?\s*$`,
  "u",
);
const BLOCK = new RegExp(String.raw`^\s*(${N})\s*(?:\[[^\]]*\])?\s*\{\s*$`, "u");
const ATTR = /^\s*(\S+)\s+(\S+)(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"([^"]*)")?\s*$/;

export function parseErd(code: string): ErdModel {
  const entities = new Map<string, ErdEntity>();
  const relations: ErdRelation[] = [];
  const ensure = (name: string) => {
    if (!entities.has(name)) entities.set(name, { name, header: null, footer: null, attributes: [] });
    return entities.get(name)!;
  };

  let current: ErdEntity | null = null;
  for (const line of splitLines(code)) {
    if (isCommentOrBlank(line.text)) continue;
    if (current) {
      if (/^\s*\}\s*$/.test(line.text)) {
        current.footer = line;
        current = null;
        continue;
      }
      const a = ATTR.exec(line.text);
      if (a) {
        current.attributes.push({
          type: a[1],
          name: a[2],
          keys: a[3] ? (a[3].split(",").map((k) => k.trim()) as ErdKey[]) : [],
          comment: a[4] ?? "",
        });
      }
      continue;
    }
    const b = BLOCK.exec(line.text);
    if (b) {
      current = ensure(b[1]);
      current.header = line;
      current.attributes = [];
      continue;
    }
    const r = REL.exec(line.text);
    if (r) {
      ensure(r[1]);
      ensure(r[5]);
      relations.push({
        line,
        a: r[1],
        b: r[5],
        left: ERD_CARDINALITIES.find((c) => c.left === r[2])?.key ?? null,
        right: ERD_CARDINALITIES.find((c) => c.right === r[4])?.key ?? null,
        lineKey: r[3] === ".." ? "nonIdentifying" : "identifying",
        label: unquote(r[6] ?? ""),
      });
    }
  }
  return { entities, relations };
}

export function relationLine(indent: string, a: string, left: string, line: string, right: string, b: string, label: string): string {
  const l = ERD_CARDINALITIES.find((c) => c.key === left)?.left ?? "||";
  const r = ERD_CARDINALITIES.find((c) => c.key === right)?.right ?? "o{";
  return `${indent}${a} ${l}${line}${r} ${b} : ${quote(oneLine(label))}`;
}

export function setRelation(code: string, rel: ErdRelation, left: string, lineKey: string, right: string, label: string): string {
  return replaceLine(code, rel.line, relationLine(rel.line.indent, rel.a, left, lineKey === "nonIdentifying" ? ".." : "--", right, rel.b, label));
}

function attributeLine(indent: string, a: ErdAttribute): string {
  const keys = (["PK", "FK", "UK"] as const).filter((k) => a.keys.includes(k));
  return `${indent}${a.type} ${a.name}${keys.length ? ` ${keys.join(", ")}` : ""}${a.comment ? ` ${quote(a.comment)}` : ""}`;
}

/**
 * 엔티티 이름과 속성을 바꾼다. 이름이 바뀌면 관계 줄의 이름도 함께 바꾼다.
 * 뒤쪽 줄부터 바꿔서 앞쪽 줄의 위치가 어긋나지 않게 한다.
 */
export function setEntity(code: string, model: ErdModel, entity: ErdEntity, name: string, attributes: ErdAttribute[]): string {
  type Edit = { start: number; end: number; text: string };
  const edits: Edit[] = [];

  if (name !== entity.name) {
    const re = new RegExp(String.raw`^(\s*)(${N})(\s+\S+\s+)(${N})`, "u");
    for (const rel of model.relations) {
      if (rel.a !== entity.name && rel.b !== entity.name) continue;
      const m = re.exec(rel.line.text);
      if (!m) continue;
      const text =
        m[1] + (m[2] === entity.name ? name : m[2]) + m[3] + (m[4] === entity.name ? name : m[4]) + rel.line.text.slice(m[0].length);
      edits.push({ start: rel.line.start, end: rel.line.end, text });
    }
  }

  const clean = attributes.filter((a) => a.type.trim() && a.name.trim());
  if (entity.header && entity.footer) {
    const inner = `${entity.header.indent}    `;
    const body = clean.map((a) => attributeLine(inner, a));
    const text = [`${entity.header.indent}${name} {`, ...body, `${entity.footer.indent}}`].join("\n");
    edits.push({ start: entity.header.start, end: entity.footer.end, text });
  } else if (clean.length) {
    const block = [`    ${name} {`, ...clean.map((a) => attributeLine("        ", a)), "    }"].join("\n");
    edits.push({ start: code.length, end: code.length, text: `${code.endsWith("\n") || !code ? "" : "\n"}${block}\n` });
  }

  edits.sort((x, y) => y.start - x.start);
  let out = code;
  for (const e of edits) out = replaceRange(out, e.start, e.end, e.text);
  return out;
}

export function connectErd(code: string, a: string, b: string): string {
  return insertLineAfter(code, null, relationLine("    ", a, "exactlyOne", "--", "zeroOrMore", b, ""));
}

export function deleteRelation(code: string, rel: ErdRelation): string {
  return removeLines(code, [rel.line.index]);
}

/** 엔티티 블록과 이 엔티티가 들어간 관계를 지운다. */
export function deleteEntity(code: string, model: ErdModel, name: string): string {
  const idx = new Set<number>();
  const e = model.entities.get(name);
  if (e?.header) {
    const end = e.footer?.index ?? e.header.index;
    for (let i = e.header.index; i <= end; i++) idx.add(i);
  }
  for (const r of model.relations) {
    if (r.a === name || r.b === name) idx.add(r.line.index);
  }
  return removeLines(code, idx);
}
