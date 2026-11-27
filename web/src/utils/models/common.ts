/** 코드 한 줄. start/end 는 코드 전체 기준 오프셋 (end 는 줄바꿈 제외) */
export interface Line {
  index: number;
  text: string;
  start: number;
  end: number;
  indent: string;
}

export function splitLines(code: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  code.split("\n").forEach((text, index) => {
    lines.push({ index, text, start, end: start + text.length, indent: /^\s*/.exec(text)?.[0] ?? "" });
    start += text.length + 1;
  });
  return lines;
}

export function replaceRange(code: string, start: number, end: number, text: string): string {
  return code.slice(0, start) + text + code.slice(end);
}

/** 한 줄 전체(들여쓰기 포함)를 바꾼다. */
export function replaceLine(code: string, line: Line, text: string): string {
  return replaceRange(code, line.start, line.end, text);
}

/** line 다음에 새 줄을 넣는다. line 이 null 이면 코드 맨 끝에 넣는다. */
export function insertLineAfter(code: string, line: Line | null, text: string): string {
  if (!line) {
    const sep = code.length === 0 || code.endsWith("\n") ? "" : "\n";
    return `${code}${sep}${text}\n`;
  }
  return replaceRange(code, line.end, line.end, `\n${text}`);
}

/** line 앞에 새 줄을 넣는다. */
export function insertLineBefore(code: string, line: Line, text: string): string {
  return replaceRange(code, line.start, line.start, `${text}\n`);
}

/** quote() 로 감싼 라벨을 원래 텍스트로 되돌린다. 따옴표가 없으면 그대로 둔다. */
export function unquote(raw: string): string {
  const t = raw.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    return t.slice(1, -1).replace(/#quot;/g, '"');
  }
  return t;
}

/** 한 줄 문법이 깨지지 않게 줄바꿈을 공백으로 바꾼다. */
export function oneLine(text: string): string {
  return text.replace(/[\r\n]+/g, " ").trim();
}

/** 식별자: 영문/숫자/_/한글 등 (공백, 기호 제외) */
export const NAME = String.raw`[\p{L}\p{N}_]+`;

export function isCommentOrBlank(text: string): boolean {
  const t = text.trim();
  return t === "" || t.startsWith("%%");
}

/** 줄 번호 → 그 자리에 둘 줄들. 빈 배열이면 그 줄을 지운다. */
export function rewriteLines(code: string, edits: Map<number, string[]>): string {
  if (edits.size === 0) return code;
  const out: string[] = [];
  code.split("\n").forEach((text, i) => {
    const e = edits.get(i);
    if (e) out.push(...e);
    else out.push(text);
  });
  return out.join("\n");
}

export function removeLines(code: string, indices: Iterable<number>): string {
  return rewriteLines(code, new Map([...indices].map((i) => [i, [] as string[]])));
}
