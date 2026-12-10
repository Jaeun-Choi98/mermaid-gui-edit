import { insertLineAfter, oneLine, replaceLine, rewriteLines, splitLines } from "./common";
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
  /** 기본 브랜치 이름 (mainBranchName 설정, 없으면 main) */
  main: string;
  /** mainBranchName 을 정한 줄 (%%{init}%% 또는 frontmatter). 없으면 null */
  mainLine: Line | null;
  direction: GitDirection;
  branches: Map<string, GitBranch>;
  commits: GitCommit[];
  /** 코드 끝에서의 현재 브랜치 (팔레트로 추가하는 줄이 올라갈 브랜치) */
  current: string;
}

export const GIT_MAIN = "main";
const MAIN_NAME = /(\bmainBranchName["']?\s*:\s*["']?)([^"',}\s]+)/;
/** 브랜치 이름: 공백/따옴표/콜론 없이 */
export const GIT_BRANCH_PATTERN = /^[^\s":]+$/;

const NAME = String.raw`("[^"]*"|[^\s"]+)`;
const HEADER = /^\s*gitGraph\b\s*(LR|TB|BT)?\s*:?\s*$/;
const COMMIT = /^\s*commit\b(.*)$/;
const BRANCH = new RegExp(String.raw`^\s*branch\s+${NAME}(.*)$`);
const CHECKOUT = new RegExp(String.raw`^\s*(?:checkout|switch)\s+${NAME}\s*$`);
const MERGE = new RegExp(String.raw`^\s*merge\s+${NAME}(.*)$`);
const CHERRY = /^\s*cherry-pick\b(.*)$/;

/**
 * 그래프 본문 줄과 기본 브랜치 이름.
 * 맨 앞 frontmatter(--- ... ---)와 %% 줄은 본문이 아니지만, 거기 적힌 mainBranchName 은 읽는다.
 */
function gitLines(code: string): { lines: Line[]; main: string; mainLine: Line | null } {
  const lines: Line[] = [];
  let main = GIT_MAIN;
  let mainLine: Line | null = null;
  let front: "before" | "in" | "after" = "before";
  for (const line of splitLines(code)) {
    const t = line.text.trim();
    if (front === "before") {
      if (t === "") continue;
      if (t === "---") {
        front = "in";
        continue;
      }
      front = "after";
    } else if (front === "in" && t === "---") {
      front = "after";
      continue;
    }
    if (front === "in" || t.startsWith("%%")) {
      const m = MAIN_NAME.exec(line.text);
      if (m && !mainLine) {
        main = m[2];
        mainLine = line;
      }
      continue;
    }
    if (t !== "") lines.push(line);
  }
  return { lines, main, mainLine };
}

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
  const { lines, main, mainLine } = gitLines(code);
  const branches = new Map<string, GitBranch>([[main, { name: main, line: null, parent: null }]]);
  const commits: GitCommit[] = [];
  let header: Line | null = null;
  let direction: GitDirection = "LR";
  let current = main;

  for (const line of lines) {
    const t = line.text;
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
  return { header, main, mainLine, direction, branches, commits, current };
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
  if (!b?.line || name === model.main) return null;
  if ([...model.branches.values()].some((o) => o.parent === name)) return null;
  const ids = new Set(model.commits.filter((c) => c.branch === name && c.id).map((c) => c.id));
  if (model.commits.some((c) => c.kind === "cherry-pick" && ids.has(c.target))) return null;

  const edits = new Map<number, string[]>();
  let current = model.main;
  for (const line of gitLines(code).lines) {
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

const MAIN_DIRECTIVE = (name: string) => `%%{init: {"gitGraph": {"mainBranchName": "${name}"}}}%%`;

/**
 * 기본 브랜치 이름을 바꾼다: mainBranchName 설정과 checkout / merge 줄.
 * 설정 줄이 없으면 맨 위에 %%{init}%% 줄을 넣고, main 으로 되돌리면 그 줄을 뺀다.
 */
export function renameGitMain(code: string, model: GitModel, to: string): string {
  const renamed = renameGitBranch(code, model.main, to);
  const ml = model.mainLine;
  if (!ml) return to === GIT_MAIN ? renamed : `${MAIN_DIRECTIVE(to)}\n${renamed}`;
  if (to === GIT_MAIN && ml.text.trim() === MAIN_DIRECTIVE(model.main)) return rewriteLines(renamed, new Map([[ml.index, []]]));
  return rewriteLines(renamed, new Map([[ml.index, [ml.text.replace(MAIN_NAME, `$1${to}`)]]]));
}

/**
 * c 커밋 시점에서 새 브랜치를 만든다.
 * c 줄 바로 뒤에 branch 줄과 원래 브랜치로 돌아가는 checkout 줄을 넣어 그 뒤 흐름은 그대로 두고,
 * 코드 끝에 새 브랜치로 이동하는 줄을 붙여 이어서 추가하는 커밋이 c 에서 이어지게 한다.
 */
export function branchFromCommit(code: string, c: GitCommit, name: string): string {
  // c 뒤에 아무 줄도 없으면 코드 끝에서 만드는 것과 같다.
  if (!gitLines(code).lines.some((l) => l.index > c.line.index)) return appendGitLine(code, `branch ${name}`);
  const at = rewriteLines(code, new Map([[c.line.index, [c.line.text, `${c.line.indent}branch ${name}`, `${c.line.indent}checkout ${c.branch}`]]]));
  return appendGitLine(at, `checkout ${name}`);
}

// ---------- 오류 검사 ----------
// Mermaid 는 아래 경우 오류를 내고 다이어그램 전체를 그리지 못한다 (gitGraph 파서의 규칙과 같게 맞춤).
//  - branch: 이미 있는 브랜치 이름
//  - checkout: 아직 없는 브랜치
//  - merge: 자기 자신 / 현재 브랜치에 커밋 없음 / 없는 브랜치 / 합칠 새 커밋 없음 / 이미 있는 커밋 id
//  - cherry-pick: 없는 커밋 / 같은 브랜치의 커밋 / 현재 브랜치에 커밋 없음 / 병합 커밋인데 parent 없음 / 바로 위가 아닌 parent

export interface GitIssue {
  line: Line;
  /** 짧은 이유 */
  message: string;
  /** 자동 정리할 때 이 줄 대신 둘 줄 (빈 배열이면 줄 삭제) */
  fix: string[];
}

interface SimCommit {
  id: string;
  branch: string;
  merge: boolean;
  parents: string[];
}

interface GitState {
  commits: Map<string, SimCommit>;
  /** 브랜치 → 머리 커밋 (커밋이 없으면 null) */
  heads: Map<string, SimCommit | null>;
  current: string;
  head: SimCommit | null;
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

function cherryPickError(st: GitState, id: string, parent: string): string {
  const src = id ? st.commits.get(id) : undefined;
  if (!src) return id ? `"${id}" 커밋이 이 줄보다 앞에 없습니다.` : "가져올 커밋 id가 없습니다.";
  if (parent && !src.parents.includes(parent)) return `"${parent}"는 "${id}"의 바로 위 커밋이 아닙니다.`;
  if (src.merge && !parent) return "병합 커밋을 가져오려면 parent를 지정해야 합니다.";
  if (src.branch === st.current) return `"${id}"는 이미 ${st.current}에 있는 커밋입니다.`;
  if (!st.heads.get(st.current)) return `${st.current}에 커밋이 없어 가져올 수 없습니다.`;
  return "";
}

function withoutId(text: string): string {
  return text.replace(/\s*\bid:\s*"[^"]*"/, "");
}

/**
 * 코드 순서대로 Mermaid 처럼 따라간다. stopAt 번째 줄 앞에서 멈춘다.
 * 문제가 있는 줄은 onIssue 에 알리고, 자동 정리한 것으로 치고 계속한다.
 */
function walkGit(code: string, stopAt: number, onIssue: (issue: GitIssue) => void): GitState {
  const { lines, main } = gitLines(code);
  const st: GitState = { commits: new Map(), heads: new Map([[main, null]]), current: main, head: null, seq: 0 };
  const add = (id: string, merge: boolean, extraParent?: string) => {
    const parents = [st.head?.id, extraParent].filter((p): p is string => !!p);
    const c: SimCommit = { id: id || `#${st.seq}`, branch: st.current, merge, parents };
    st.seq++;
    st.commits.set(c.id, c);
    st.head = c;
    st.heads.set(st.current, c);
  };
  const branch = (name: string) => {
    st.heads.set(name, st.head);
    st.current = name;
  };
  const checkout = (name: string) => {
    st.current = name;
    st.head = st.heads.get(name) ?? null;
  };

  for (const line of lines) {
    if (line.index >= stopAt) break;
    const t = line.text;
    let m = COMMIT.exec(t);
    if (m) {
      add(attr(m[1], "id"), false);
      continue;
    }
    m = BRANCH.exec(t);
    if (m) {
      const name = unq(m[1]);
      if (st.heads.has(name)) {
        onIssue({ line, message: `${name} 브랜치가 이미 있습니다.`, fix: [`${line.indent}checkout ${m[1]}`] });
        checkout(name);
      } else branch(name);
      continue;
    }
    m = CHECKOUT.exec(t);
    if (m) {
      const name = unq(m[1]);
      if (!st.heads.has(name)) {
        onIssue({ line, message: `${name} 브랜치가 아직 없습니다.`, fix: [`${line.indent}branch ${m[1]}`] });
        branch(name);
      } else checkout(name);
      continue;
    }
    m = MERGE.exec(t);
    if (m) {
      const target = unq(m[1]);
      const message = mergeError(st, target);
      if (message) {
        onIssue({ line, message, fix: [] });
        continue;
      }
      const id = attr(m[2], "id");
      if (id && st.commits.has(id)) {
        onIssue({ line, message: `커밋 id "${id}"가 이미 있습니다.`, fix: [withoutId(t)] });
        add("", true, st.heads.get(target)?.id);
      } else add(id, true, st.heads.get(target)?.id);
      continue;
    }
    m = CHERRY.exec(t);
    if (m) {
      const id = attr(m[1], "id");
      const message = cherryPickError(st, id, attr(m[1], "parent"));
      if (message) onIssue({ line, message, fix: [] });
      else add("", false, id);
    }
  }
  return st;
}

/** 코드 끝(또는 stopAt 줄 앞)에서 target 을 병합하면 생기는 문제. 문제없으면 빈 문자열 */
export function mergeProblemAt(code: string, target: string, stopAt = Infinity): string {
  return mergeError(walkGit(code, stopAt, () => undefined), target);
}

/** Mermaid 가 오류를 낼 줄들 */
export function gitIssues(code: string): GitIssue[] {
  const issues: GitIssue[] = [];
  walkGit(code, Infinity, (i) => issues.push(i));
  return issues;
}

/**
 * 문제가 있는 줄을 정리한다: 이미 있는 branch → checkout, 없는 checkout → branch,
 * 겹치는 merge id → id 제거, 그 밖의 merge / cherry-pick → 줄 삭제.
 */
export function fixGitIssues(code: string): string {
  const issues = gitIssues(code);
  return issues.length ? rewriteLines(code, new Map(issues.map((i) => [i.line.index, i.fix]))) : code;
}

/** 지우기 전 코드에 문제가 없었으면, 지운 뒤 생긴 문제(새 커밋이 없어진 병합 등)도 함께 정리한다. */
function withMergesCleaned(before: string, after: string): string {
  return gitIssues(before).length ? after : fixGitIssues(after);
}
