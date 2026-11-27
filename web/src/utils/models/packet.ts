import { insertLineAfter, isCommentOrBlank, oneLine, replaceLine, replaceRange, rewriteLines, splitLines } from "./common";
import type { Line } from "./common";

export interface PacketBlock {
  line: Line;
  /** +n 형태면 "bits", 0-15 / 16 형태면 "range" */
  form: "bits" | "range";
  /** 실제 비트 범위 (계산값) */
  start: number;
  end: number;
  label: string;
}

export interface PacketModel {
  title: { line: Line; text: string } | null;
  blocks: PacketBlock[];
}

const BLOCK = /^\s*(?:(\d+)(?:\s*-\s*(\d+))?|\+(\d+))\s*:\s*"([^"]*)"\s*$/;

export function parsePacket(code: string): PacketModel {
  const blocks: PacketBlock[] = [];
  let title: PacketModel["title"] = null;
  let next = 0;
  for (const line of splitLines(code)) {
    const t = line.text;
    if (isCommentOrBlank(t) || /^\s*packet(-beta)?\s*$/.test(t)) continue;
    const tm = /^\s*title\s+(.*)$/.exec(t);
    if (tm) {
      title = { line, text: tm[1].trim() };
      continue;
    }
    const m = BLOCK.exec(t);
    if (!m) continue;
    if (m[3]) {
      const bits = Number(m[3]);
      blocks.push({ line, form: "bits", start: next, end: next + bits - 1, label: m[4] });
      next += bits;
    } else {
      const start = Number(m[1]);
      const end = m[2] ? Number(m[2]) : start;
      blocks.push({ line, form: "range", start, end, label: m[4] });
      next = end + 1;
    }
  }
  return { title, blocks };
}

function cleanLabel(label: string): string {
  return oneLine(label).replace(/"/g, "'");
}

export function setPacketBlock(code: string, b: PacketBlock, label: string, start: number, end: number): string {
  const head = b.form === "bits" ? `+${end - start + 1}` : start === end ? `${start}` : `${start}-${end}`;
  return replaceLine(code, b.line, `${b.line.indent}${head}: "${cleanLabel(label)}"`);
}

export function packetBlockLine(bits: number, label: string): string {
  return `+${bits}: "${cleanLabel(label)}"`;
}

export function setPacketTitle(code: string, model: PacketModel, title: string): string {
  const t = oneLine(title);
  if (model.title) {
    if (!t) return replaceRange(code, model.title.line.start, Math.min(code.length, model.title.line.end + 1), "");
    return replaceLine(code, model.title.line, `${model.title.line.indent}title ${t}`);
  }
  if (!t) return code;
  const header = splitLines(code).find((l) => /^\s*packet(-beta)?\s*$/.test(l.text)) ?? null;
  return insertLineAfter(code, header, `    title ${t}`);
}

/** 미리보기에서 클릭한 비트 번호가 속한 필드 */
export function blockIndexAtBit(model: PacketModel, bit: number): number {
  return model.blocks.findIndex((b) => bit >= b.start && bit <= b.end);
}

/**
 * 필드를 지운다. 비트 번호가 비지 않도록 뒤에 오는 "시작-끝" 형식 필드의 번호를 지운 크기만큼 당긴다.
 * (+n 형식은 앞 필드에 이어서 계산되므로 그대로 둔다.)
 */
export function deletePacketBlock(code: string, model: PacketModel, index: number): string {
  const b = model.blocks[index];
  if (!b) return code;
  const size = b.end - b.start + 1;
  const edits = new Map<number, string[]>([[b.line.index, []]]);
  for (const nb of model.blocks.slice(index + 1)) {
    if (nb.form !== "range") continue;
    const s = nb.start - size;
    const e = nb.end - size;
    edits.set(nb.line.index, [`${nb.line.indent}${s === e ? s : `${s}-${e}`}: "${nb.label}"`]);
  }
  return rewriteLines(code, edits);
}
