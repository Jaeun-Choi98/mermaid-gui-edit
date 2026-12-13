import type { DiagramType } from "../types/diagram";

export const INDENT = "    ";

/** 새 다이어그램을 만들 때 넣는 기본 코드 */
export const TEMPLATE_CODE: Record<DiagramType, string> = {
  flowchart: `flowchart TD
    start(["시작"]) --> input[/"입력"/]
    input --> check{"조건"}
    check -->|예| save[("저장소")]
    check -->|아니오| done(["종료"])
    save --> done
`,
  sequence: `sequenceDiagram
    actor User as 사용자
    participant Server as 서버
    User->>+Server: 요청
    Server-->>-User: 응답
`,
  erd: `erDiagram
    CUSTOMER ||--o{ ORDER : "주문한다"
    CUSTOMER {
        string id PK
        string name
    }
    ORDER {
        string id PK
        string customer_id FK
    }
`,
  state: `stateDiagram-v2
    [*] --> Idle
    Idle : 대기
    Idle --> Running : 시작
    Running : 실행 중
    Running --> Idle : 중지
    Running --> [*] : 종료
`,
  timeline: `timeline
    title 프로젝트 일정
    section 준비
        1월 : 요구사항 정리 : 설계
    section 개발
        2월 : 구현
        3월 : 테스트 : 배포
`,
  packet: `packet
    title UDP 헤더
    +16: "Source Port"
    +16: "Destination Port"
    +16: "Length"
    +16: "Checksum"
    +32: "Data"
`,
  gitgraph: `gitGraph
    commit id: "초기화"
    branch develop
    commit id: "기능 개발"
    commit id: "버그 수정"
    checkout main
    merge develop tag: "v1.0"
`,
  gantt: `gantt
    title 프로젝트 일정
    dateFormat YYYY-MM-DD
    axisFormat %m-%d
    excludes weekends
    section 기획
        요구사항 정리 :done, req, 2026-01-05, 5d
        화면 설계 :active, ui, after req, 4d
    section 개발
        API 개발 :crit, api, after ui, 10d
        화면 개발 :7d
        출시 :milestone, after api, 0d
`,
};

/** 노드/참여자/엔티티 ID 형식: 영문자로 시작, 영문·숫자·_ 만 사용 */
export const ID_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

/** 라벨을 큰따옴표로 감싼다. 괄호 같은 특수문자가 있어도 문법이 깨지지 않는다. */
export function quote(text: string): string {
  return `"${text.replace(/"/g, "#quot;")}"`;
}

export interface InsertResult {
  code: string;
  /** 삽입 후 커서 위치 */
  cursor: number;
}

/**
 * 커서가 있는 줄 다음에 snippet 을 새 줄로 넣는다. 커서 정보가 없으면 맨 끝에 넣는다.
 * snippet 의 각 줄에는 들여쓰기를 붙인다.
 */
export function insertLines(code: string, snippet: string, cursor: number | null): InsertResult {
  const block = snippet
    .split("\n")
    .map((line) => (line ? INDENT + line : line))
    .join("\n");

  let at: number;
  if (cursor === null) {
    at = code.length;
  } else {
    const nl = code.indexOf("\n", cursor);
    at = nl === -1 ? code.length : nl;
  }

  const before = code.slice(0, at);
  const after = code.slice(at);
  const prefix = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
  const inserted = prefix + block;
  // 맨 끝에 넣을 때는 줄바꿈으로 마무리해서 다음 삽입이 깔끔하게 이어지게 한다.
  const suffix = after.length === 0 ? "\n" : "";
  return {
    code: before + inserted + suffix + after,
    cursor: before.length + inserted.length,
  };
}

/** flowchart 첫 줄의 방향(TD/LR/...)을 읽는다. */
export function getFlowDirection(code: string): string | null {
  const m = /^\s*(?:flowchart|graph)\s+(TB|TD|BT|RL|LR)\b/m.exec(code);
  return m ? m[1] : null;
}

/** flowchart 첫 줄의 방향을 바꾼다. 헤더가 없으면 맨 앞에 추가한다. */
export function setFlowDirection(code: string, dir: string): string {
  const header = /^(\s*)(flowchart|graph)(?:[ \t]+(?:TB|TD|BT|RL|LR)\b)?/m;
  if (header.test(code)) {
    return code.replace(header, `$1$2 ${dir}`);
  }
  return `flowchart ${dir}\n${code}`;
}

const FLOW_KEYWORDS = new Set([
  "flowchart", "graph", "subgraph", "end", "style", "classDef", "class",
  "linkStyle", "click", "direction", "TB", "TD", "BT", "RL", "LR",
]);

function unique(ids: Iterable<string>, exclude?: Set<string>): string[] {
  const out = new Set<string>();
  for (const id of ids) {
    if (!exclude?.has(id)) out.add(id);
  }
  return [...out];
}

/** 연결 폼의 자동완성용으로 코드에서 flowchart 노드 ID 를 대략 뽑는다. */
export function extractFlowNodeIds(code: string): string[] {
  // 따옴표 문자열과 |라벨| 은 지워서 그 안의 단어가 ID 로 잡히지 않게 한다.
  const cleaned = code.replace(/"[^"\n]*"/g, '""').replace(/\|[^|\n]*\|/g, "");
  const ids: string[] = [];
  const def = /(?:^|[\s;&>])([A-Za-z_]\w*)\s*(?=[[({>])/gm;
  const edgeLeft = /([A-Za-z_]\w*)\s*(?=--|-\.|==|&)/g;
  const edgeRight = /(?:-->|---|-\.->|-\.-|==>|===|&)\s*([A-Za-z_]\w*)/g;
  for (const re of [def, edgeLeft, edgeRight]) {
    for (const m of cleaned.matchAll(re)) ids.push(m[1]);
  }
  return unique(ids, FLOW_KEYWORDS);
}

/** sequence 참여자 ID 를 뽑는다. */
export function extractParticipantIds(code: string): string[] {
  const ids: string[] = [];
  for (const m of code.matchAll(/^\s*(?:participant|actor)\s+([^\s]+)/gm)) ids.push(m[1]);
  for (const m of code.matchAll(/^\s*(\w+)\s*--?(?:>>|>|x|\))[+-]?\s*(\w+)\s*:/gm)) {
    ids.push(m[1], m[2]);
  }
  return unique(ids);
}

/** ERD 엔티티 이름을 뽑는다. */
export function extractEntityNames(code: string): string[] {
  const ids: string[] = [];
  for (const m of code.matchAll(/^\s*([A-Za-z_][\w-]*)\s*\{/gm)) ids.push(m[1]);
  for (const m of code.matchAll(/^\s*([\w-]+)\s+[|}][o|](?:--|\.\.)[o|][|{]\s+([\w-]+)/gm)) {
    ids.push(m[1], m[2]);
  }
  return unique(ids, new Set(["erDiagram"]));
}

/** prefix + 숫자 형태로 아직 쓰이지 않은 ID 를 만든다. */
export function nextId(prefix: string, used: string[]): string {
  const set = new Set(used);
  let n = 1;
  while (set.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}
