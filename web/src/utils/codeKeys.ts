// 코드 입력칸(textarea) 키 처리: Tab 들여쓰기, Shift+Tab 내어쓰기, Enter 들여쓰기 유지.

const INDENT = "    ";

/**
 * start~end 를 text 로 바꾸고 선택 범위를 selStart~selEnd 로 둔다.
 * execCommand 는 브라우저 되돌리기(Ctrl/⌘+Z) 기록을 남기므로 먼저 쓰고,
 * 지원하지 않는 브라우저에서는 setRangeText 로 대신한다 (이 경우 되돌리기 기록은 남지 않는다).
 */
function replaceRange(t: HTMLTextAreaElement, start: number, end: number, text: string, selStart: number, selEnd: number) {
  t.setSelectionRange(start, end);
  const before = t.value;
  const ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
  const expected = before.slice(0, start) + text + before.slice(end);
  if (!ok || t.value !== expected) {
    t.value = before;
    t.setRangeText(text, start, end);
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }
  t.setSelectionRange(selStart, selEnd);
}

/** 선택 범위가 걸친 줄들의 시작·끝 위치. 선택이 다음 줄 맨 앞에서 끝나면 그 줄은 뺀다. */
function lineBlock(value: string, start: number, end: number) {
  const blockStart = value.lastIndexOf("\n", start - 1) + 1;
  let last = end;
  if (end > start && value[end - 1] === "\n") last = end - 1;
  const nl = value.indexOf("\n", last);
  const blockEnd = nl === -1 ? value.length : nl;
  return { blockStart, blockEnd: Math.max(blockEnd, blockStart) };
}

/** 줄 앞 공백을 최대 4칸(또는 탭 1개)까지 뺀 결과와 뺀 글자 수 */
function outdent(line: string): [string, number] {
  if (line.startsWith("\t")) return [line.slice(1), 1];
  const n = Math.min(INDENT.length, line.length - line.trimStart().length);
  return [line.slice(n), n];
}

/** 처리한 키면 true (호출한 쪽에서 preventDefault 한다). */
export function handleCodeKey(t: HTMLTextAreaElement, e: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
  const { value, selectionStart: start, selectionEnd: end } = t;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;

  if (e.key === "Tab") {
    const multiLine = value.slice(start, end).includes("\n");
    if (!e.shiftKey && !multiLine) {
      replaceRange(t, start, end, INDENT, start + INDENT.length, start + INDENT.length);
      return true;
    }
    const { blockStart, blockEnd } = lineBlock(value, start, end);
    const lines = value.slice(blockStart, blockEnd).split("\n");
    if (!e.shiftKey) {
      const next = lines.map((l) => INDENT + l).join("\n");
      // 선택이 줄 맨 앞에서 시작했으면 새로 넣은 공백까지 선택에 포함한다
      const nextStart = start === blockStart ? start : start + INDENT.length;
      replaceRange(t, blockStart, blockEnd, next, nextStart, end + INDENT.length * lines.length);
      return true;
    }
    const results = lines.map(outdent);
    const removed = results.reduce((sum, [, n]) => sum + n, 0);
    if (removed === 0) return true;
    const firstRemoved = Math.min(results[0][1], start - blockStart);
    const nextStart = start - firstRemoved;
    const nextEnd = Math.max(nextStart, end - removed);
    replaceRange(t, blockStart, blockEnd, results.map(([l]) => l).join("\n"), nextStart, start === end ? nextStart : nextEnd);
    return true;
  }

  if (e.key === "Enter" && !e.shiftKey) {
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const indent = /^[ \t]*/.exec(value.slice(lineStart, start))?.[0] ?? "";
    if (!indent) return false;
    const text = "\n" + indent;
    replaceRange(t, start, end, text, start + text.length, start + text.length);
    return true;
  }

  return false;
}
