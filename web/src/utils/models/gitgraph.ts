import { insertLineAfter, isCommentOrBlank, oneLine, replaceLine, rewriteLines, splitLines } from "./common";
import type { Line } from "./common";

/**
 * gitGraph 코드에서 브랜치와 커밋을 찾는다.
 * commit / merge / cherry-pick 한 줄이 커밋 하나이고, 미리보기에도 이 순서대로 그려진다.
 * branch X 는 브랜치를 만들고 바로 그 브랜치로 이동한다.
 */

export type GitCommitType = "NORMAL" | "REVERSE" | "HIGHLIGHT";
export type GitDirection = "LR" | "TB" | "BT";

export interface GitCommit {
  line: Line;
  kind: "commit" | "merge" | "cherry-pick";
  /** 이 커밋이 올라간 브랜치 */
  branch: string;
  /** 직접 지정한 id. 없으면 빈 문자열 (Mermaid 가 자동으로 붙인다) */
  id: string;
  type: GitCommitType;
  tag: string;
  /** merge: 합칠 브랜치, cherry-pick: 가져올 커밋 id */
  target: string;
}

export interface GitBranch {
  name: string;
  /** branch 줄. main 처럼 선언 없이 있는 브랜치면 null */
  line: Line | null;
  /** 이 브랜치를 만들 때 있던 브랜치 */
  parent: string | null;
}

export interface GitModel {
  header: Line | null;
  direction: GitDirection;
  branches: Map<string, GitBranch>;
  commits: GitCommit[];
  /** 코드 끝에서의 현재 브랜치 (팔레트로 추가하는 줄이 올라갈 브랜치) */
  current: string;
}

export const GIT_MAIN = "main";
/** 브랜치 이름: 공백/따옴표/콜론 없이 */
export const GIT_BRANCH_PATTERN = /^[^\s":]+$/;

const NAME = String.raw`("[^"]*"|[^\s"]+)`;
const HEADER = /^\s*gitGraph\b\s*(LR|TB|BT)?\s*:?\s*$/;
const COMMIT = /^\s*commit\b(.*)$/;
const BRANCH = new RegExp(String.raw`^\s*branch\s+${NAME}(.*)$`);
const CHECKOUT = new RegExp(String.raw`^\s*(?:checkout|switch)\s+${NAME}\s*$`);
const MERGE = new RegExp(String.raw`^\s*merge\s+${NAME}(.*)$`);
const CHERRY = /^\s*cherry-pick\b(.*)$/;

function unq(name: string): string {
  return name.startsWith('"') ? name.slice(1, -1) : name;
}

function attr(rest: string, key: string): string {
  return new RegExp(String.raw`\b${key}:\s*"([^"]*)"`).exec(rest)?.[1] ?? "";
}

function typeOf(rest: string): GitCommitType {
  const t = /\btype:\s*(NORMAL|REVERSE|HIGHLIGHT)\b/.exec(rest)?.[1];
  return (t as GitCommitType | undefined) ?? "NORMAL";
}

export function parseGitGraph(code: string): GitModel {
  const branches = new Map<string, GitBranch>([[GIT_MAIN, { name: GIT_MAIN, line: null, parent: null }]]);
  const commits: GitCommit[] = [];
  let header: Line | null = null;
  let direction: GitDirection = "LR";
  let current = GIT_MAIN;

  for (const line of splitLines(code)) {
    const t = line.text;
    if (isCommentOrBlank(t)) continue;
    let m = HEADER.exec(t);
    if (m && !header) {
      header = line;
      direction = (m[1] as GitDirection | undefined) ?? "LR";
      continue;
    }
    m = COMMIT.exec(t);
    if (m) {
      commits.push({ line, kind: "commit", branch: current, id: attr(m[1], "id"), type: typeOf(m[1]), tag: attr(m[1], "tag"), target: "" });
      continue;
    }
    m = BRANCH.exec(t);
    if (m) {
      const name = unq(m[1]);
      if (!branches.has(name)) branches.set(name, { name, line, parent: current });
      current = name;
      continue;
    }
    m = CHECKOUT.exec(t);
    if (m) {
      current = unq(m[1]);
      continue;
    }
    m = MERGE.exec(t);
    if (m) {
      commits.push({ line, kind: "merge", branch: current, id: attr(m[2], "id"), type: typeOf(m[2]), tag: attr(m[2], "tag"), target: unq(m[1]) });
      continue;
    }
    m = CHERRY.exec(t);
    if (m) {
      commits.push({ line, kind: "cherry-pick", branch: current, id: "", type: "NORMAL", tag: attr(m[1], "tag"), target: attr(m[1], "id") });
    }
  }
  return { header, direction, branches, commits, current };
}

function clean(text: string): string {
  return oneLine(text).replace(/"/g, "'");
}

/** id/type/tag 속성 문자열. 기본값은 쓰지 않는다. */
export function commitAttrs(id: string, type: GitCommitType, tag: string): string {
  const parts: string[] = [];
  if (clean(id)) parts.push(`id: "${clean(id)}"`);
  if (type !== "NORMAL") parts.push(`type: ${type}`);
  if (clean(tag)) parts.push(`tag: "${clean(tag)}"`);
  return parts.join(" ");
}

function withAttrs(head: string, attrs: string): string {
  return attrs ? `${head} ${attrs}` : head;
}

export function commitLine(id: string, type: GitCommitType, tag: string): string {
  return withAttrs("commit", commitAttrs(id, type, tag));
}

export function mergeLine(branch: string, tag: string): string {
  return withAttrs(`merge ${branch}`, commitAttrs("", "NORMAL", tag));
}

export function cherryPickLine(id: string, tag: string): string {
  return withAttrs(`cherry-pick id: "${clean(id)}"`, clean(tag) ? `tag: "${clean(tag)}"` : "");
}

/** 코드 맨 끝에 줄을 붙인다. gitGraph 는 줄 순서가 곧 브랜치 흐름이라 커서 위치가 아닌 끝에 넣는다. */
export function appendGitLine(code: string, text: string): string {
  return insertLineAfter(code, null, `    ${text}`);
}

export function setGitDirection(code: string, model: GitModel, dir: GitDirection): string {
  const text = dir === "LR" ? "gitGraph" : `gitGraph ${dir}:`;
  if (model.header) return replaceLine(code, model.header, `${model.header.indent}${text}`);
  return `${text}\n${code}`;
}

/**
 * 커밋의 id/type/tag 를 바꾼다. msg:, parent: 같은 다른 속성은 그대로 둔다.
 * id 가 바뀌면 그 id 를 가져오는 cherry-pick 도 함께 바꾼다.
 */
export function setGitCommit(code: string, model: GitModel, c: GitCommit, id: string, type: GitCommitType, tag: string): string {
  const edits = new Map<number, string[]>();
  const t = c.line.text;
  let head: string;
  let rest: string;
  if (c.kind === "merge") {
    const m = MERGE.exec(t)!;
    head = `merge ${m[1]}`;
    rest = m[2];
  } else if (c.kind === "cherry-pick") {
    head = `cherry-pick id: "${c.target}"`;
    rest = CHERRY.exec(t)![1].replace(/\bid:\s*"[^"]*"/, "");
  } else {
    head = "commit";
    rest = COMMIT.exec(t)![1];
  }
  const others = rest.replace(/\b(?:id|tag):\s*"[^"]*"/g, "").replace(/\btype:\s*\w+/g, "").replace(/\s+/g, " ").trim();
  const attrs = c.kind === "cherry-pick" ? (clean(tag) ? `tag: "${clean(tag)}"` : "") : commitAttrs(id, type, tag);
  edits.set(c.line.index, [`${c.line.indent}${[head, attrs, others].filter(Boolean).join(" ")}`]);

  const newId = clean(id);
  if (c.kind !== "cherry-pick" && c.id && newId !== c.id) {
    for (const o of model.commits) {
      if (o.kind === "cherry-pick" && o.target === c.id) {
        edits.set(o.line.index, [o.line.text.replace(/\bid:\s*"[^"]*"/, `id: "${newId}"`)]);
      }
    }
  }
  return rewriteLines(code, edits);
}

/** 커밋 줄을 지운다. 그 때문에 합칠 새 커밋이 없어진 병합도 지운다. 다른 곳에서 cherry-pick 하는 커밋이면 null. */
export function deleteGitCommit(code: string, model: GitModel, c: GitCommit): string | null {
  if (c.id && model.commits.some((o) => o.kind === "cherry-pick" && o.target === c.id)) return null;
  return withMergesCleaned(code, rewriteLines(code, new Map([[c.line.index, []]])));
}

function nameRe(name: string): string {
  return `(?:"${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"|${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`;
}

/** 브랜치 이름을 바꾼다: branch / checkout / switch / merge 줄. */
export function renameGitBranch(code: string, from: string, to: string): string {
  const n = nameRe(from);
  const re = new RegExp(String.raw`^(\s*(?:branch|checkout|switch|merge)\s+)${n}(?=\s|$)`);
  const edits = new Map<number, string[]>();
  for (const line of splitLines(code)) {
    if (re.test(line.text)) edits.set(line.index, [line.text.replace(re, `$1${to}`)]);
  }
  return rewriteLines(code, edits);
}

/**
 * 브랜치를 지운다: branch 줄, 그 브랜치에 있는 동안의 줄(커밋/이동), 그 브랜치로 이동하는 줄, 그 브랜치를 합치는 merge 줄.
 * main 이거나, 이 브랜치에서 다른 브랜치를 만들었거나, 이 브랜치의 커밋을 cherry-pick 하면 null.
 */
export function deleteGitBranch(code: string, model: GitModel, name: string): string | null {
  const b = model.branches.get(name);
  if (!b?.line || name === GIT_MAIN) return null;
  if ([...model.branches.values()].some((o) => o.parent === name)) return null;
  const ids = new Set(model.commits.filter((c) => c.branch === name && c.id).map((c) => c.id));
  if (model.commits.some((c) => c.kind === "cherry-pick" && ids.has(c.target))) return null;

  const edits = new Map<number, string[]>();
  let current = GIT_MAIN;
  for (const line of splitLines(code)) {
    const t = line.text;
    let m = BRANCH.exec(t);
    if (m) {
      current = unq(m[1]);
      if (current === name) edits.set(line.index, []);
      continue;
    }
    m = CHECKOUT.exec(t);
    if (m) {
      current = unq(m[1]);
      if (current === name) edits.set(line.index, []);
      continue;
    }
    m = MERGE.exec(t);
    if (m && unq(m[1]) === name) {
      edits.set(line.index, []);
      continue;
    }
    if (current === name && (COMMIT.test(t) || MERGE.test(t) || CHERRY.test(t))) edits.set(line.index, []);
  }
  return withMergesCleaned(code, rewriteLines(code, edits));
}

// ---------- 병합 검사 ----------
// Mermaid 는 아래 경우 merge 에서 오류를 내고 다이어그램 전체를 그리지 못한다.
// 같은 규칙으로 코드를 따라가며 미리 찾는다.

export interface MergeIssue {
  line: Line;
  branch: string;
  message: string;
}

interface GitState {
  /** 브랜치 → 머리 커밋이 올라간 브랜치 이름 (커밋이 없으면 null) */
  heads: Map<string, { seq: number; branch: string } | null>;
  current: string;
  head: { seq: number; branch: string } | null;
  seq: number;
}

function mergeError(st: GitState, target: string): string {
  const cur = st.heads.get(st.current) ?? null;
  const other = st.heads.get(target);
  if (target === st.current) return "현재 브랜치 자신은 병합할 수 없습니다.";
  if (!cur) return `${st.current}에 커밋이 없어 병합할 수 없습니다.`;
  if (other === undefined) return `${target} 브랜치가 없습니다.`;
  if (!other || other === cur || cur.branch === target) return `${target}에 ${st.current}로 합칠 새 커밋이 없습니다.`;
  return "";
}

/**
 * 코드 순서대로 브랜치 머리를 따라간다. stopAt 번째 줄 앞에서 멈춘다.
 * 잘못된 merge 는 onInvalid 에 알리고 없는 것으로 치고 계속한다 (자동 정리한 결과와 같게).
 */
function walkGit(code: string, stopAt: number, onInvalid: (issue: MergeIssue) => void): GitState {
  const st: GitState = { heads: new Map([[GIT_MAIN, null]]), current: GIT_MAIN, head: null, seq: 0 };
  const add = () => {
    const c = { seq: st.seq++, branch: st.current };
    st.head = c;
    st.heads.set(st.current, c);
  };
  for (const line of splitLines(code)) {
    if (line.index >= stopAt) break;
    const t = line.text;
    if (isCommentOrBlank(t)) continue;
    if (COMMIT.test(t) || CHERRY.test(t)) {
      add();
      continue;
    }
    let m = BRANCH.exec(t);
    if (m) {
      const name = unq(m[1]);
      if (!st.heads.has(name)) st.heads.set(name, st.head);
      st.current = name;
      continue;
    }
    m = CHECKOUT.exec(t);
    if (m) {
      st.current = unq(m[1]);
      st.head = st.heads.get(st.current) ?? null;
      continue;
    }
    m = MERGE.exec(t);
    if (m) {
      const target = unq(m[1]);
      const message = mergeError(st, target);
      if (message) onInvalid({ line, branch: target, message });
      else add();
    }
  }
  return st;
}

/** 코드 끝(또는 stopAt 줄 앞)에서 target 을 병합하면 생기는 문제. 문제없으면 빈 문자열 */
export function mergeProblemAt(code: string, target: string, stopAt = Infinity): string {
  return mergeError(walkGit(code, stopAt, () => undefined), target);
}

/** Mermaid 가 오류를 낼 merge 줄들 */
export function invalidMerges(code: string): MergeIssue[] {
  const issues: MergeIssue[] = [];
  walkGit(code, Infinity, (i) => issues.push(i));
  return issues;
}

/** 잘못된 merge 줄을 지운다. */
export function removeInvalidMerges(code: string): string {
  const issues = invalidMerges(code);
  return issues.length ? rewriteLines(code, new Map(issues.map((i) => [i.line.index, [] as string[]]))) : code;
}

/** 지우기 전 코드에 문제가 없었으면, 지운 뒤 생긴 잘못된 merge 도 함께 지운다. */
function withMergesCleaned(before: string, after: string): string {
  return invalidMerges(before).length ? after : removeInvalidMerges(after);
}
