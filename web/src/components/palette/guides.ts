/**
 * 팔레트 툴팁에 보여줄 요소별 의미.
 * Mermaid 가 정한 의미가 아니라 순서도(ISO 5807)/UML 에서 흔히 쓰는 관례다.
 */

export interface Guide {
  name: string;
  meaning: string;
  /** 툴팁에 보여줄 문법 예시 */
  syntax: string;
}

// ---------- Flowchart ----------

export type FlowShapeKey =
  | "rect" | "rounded" | "stadium" | "subroutine" | "cylinder" | "circle"
  | "doubleCircle" | "rhombus" | "hexagon" | "parallelogram" | "trapezoid" | "asymmetric";

export interface FlowShape extends Guide {
  key: FlowShapeKey;
  open: string;
  close: string;
}

function shape(key: FlowShapeKey, name: string, open: string, close: string, meaning: string): FlowShape {
  return { key, name, open, close, meaning, syntax: `A${open}텍스트${close}` };
}

export const FLOW_SHAPES: FlowShape[] = [
  shape("rect", "사각형", "[", "]", "처리, 작업 단계"),
  shape("rounded", "둥근 사각형", "(", ")", "일반 단계, 이벤트"),
  shape("stadium", "스타디움", "([", "])", "시작 / 종료"),
  shape("subroutine", "서브루틴", "[[", "]]", "하위 프로세스, 다른 흐름 호출"),
  shape("cylinder", "원통형", "[(", ")]", "데이터베이스, 저장소"),
  shape("circle", "원", "((", "))", "연결점, 상태"),
  shape("doubleCircle", "이중 원", "(((", ")))", "최종 종료 지점"),
  shape("rhombus", "마름모", "{", "}", "조건 분기 (예/아니오)"),
  shape("hexagon", "육각형", "{{", "}}", "준비, 초기화"),
  shape("parallelogram", "평행사변형", "[/", "/]", "입력 / 출력"),
  shape("trapezoid", "사다리꼴", "[/", "\\]", "수동 작업"),
  shape("asymmetric", "비대칭", ">", "]", "신호, 플래그, 주석"),
];

export interface FlowLink extends Guide {
  key: string;
  arrow: string;
}

export const FLOW_LINKS: FlowLink[] = [
  { key: "solid", arrow: "-->", name: "실선 화살표", meaning: "일반 흐름", syntax: "A --> B" },
  { key: "dotted", arrow: "-.->", name: "점선 화살표", meaning: "선택적이거나 비동기적인 흐름", syntax: "A -.-> B" },
  { key: "thick", arrow: "==>", name: "굵은 화살표", meaning: "주요 흐름 강조", syntax: "A ==> B" },
  { key: "open", arrow: "---", name: "화살표 없는 선", meaning: "방향 없이 관련만 표시", syntax: "A --- B" },
];

export const FLOW_DIRECTIONS: (Guide & { key: string })[] = [
  { key: "TD", name: "TD", meaning: "위에서 아래로", syntax: "flowchart TD" },
  { key: "LR", name: "LR", meaning: "왼쪽에서 오른쪽으로", syntax: "flowchart LR" },
  { key: "BT", name: "BT", meaning: "아래에서 위로", syntax: "flowchart BT" },
  { key: "RL", name: "RL", meaning: "오른쪽에서 왼쪽으로", syntax: "flowchart RL" },
];

// ---------- Sequence ----------

export const SEQ_PARTICIPANTS: (Guide & { key: "participant" | "actor" })[] = [
  { key: "participant", name: "참여자", meaning: "시스템, 서비스, 서버", syntax: "participant A" },
  { key: "actor", name: "액터", meaning: "사람(사용자)", syntax: "actor U" },
];

export const SEQ_MESSAGES: (Guide & { key: string; arrow: string })[] = [
  { key: "sync", arrow: "->>", name: "동기 요청", meaning: "응답을 기다리는 호출", syntax: "A->>B: 요청" },
  { key: "reply", arrow: "-->>", name: "응답", meaning: "요청에 대한 반환", syntax: "B-->>A: 응답" },
  { key: "async", arrow: "-)", name: "비동기 메시지", meaning: "응답을 기다리지 않는 전송 (이벤트, 큐)", syntax: "A-)B: 이벤트" },
  { key: "fail", arrow: "-x", name: "실패 / 거부", meaning: "실패하거나 거부된 메시지", syntax: "A-xB: 요청" },
];

export const SEQ_ACTIVATIONS: (Guide & { key: "" | "+" | "-" })[] = [
  { key: "", name: "없음", meaning: "활성화 표시를 바꾸지 않음", syntax: "A->>B: 요청" },
  { key: "+", name: "받는 쪽 활성화", meaning: "받는 쪽이 이 메시지부터 처리 중임을 표시", syntax: "A->>+B: 요청" },
  { key: "-", name: "보내는 쪽 비활성화", meaning: "보내는 쪽의 처리가 이 메시지로 끝남을 표시 (주로 응답)", syntax: "B-->>-A: 응답" },
];

export const SEQ_BLOCKS: (Guide & { key: string; template: (cond: string) => string })[] = [
  {
    key: "loop", name: "반복", meaning: "반복 처리", syntax: "loop 조건 ... end",
    template: (c) => `loop ${c || "반복 조건"}\n    \nend`,
  },
  {
    key: "alt", name: "조건 분기", meaning: "조건에 따라 갈리는 흐름", syntax: "alt 조건 ... else ... end",
    template: (c) => `alt ${c || "조건"}\n    \nelse 그 외\n    \nend`,
  },
  {
    key: "opt", name: "선택", meaning: "조건이 맞을 때만 실행", syntax: "opt 조건 ... end",
    template: (c) => `opt ${c || "조건"}\n    \nend`,
  },
  {
    key: "par", name: "병렬", meaning: "동시에 실행", syntax: "par 작업1 ... and 작업2 ... end",
    template: (c) => `par ${c || "작업1"}\n    \nand 작업2\n    \nend`,
  },
];

export const SEQ_NOTE_POSITIONS: (Guide & { key: string })[] = [
  { key: "over", name: "위", meaning: "참여자 위에 표시. 두 참여자를 쉼표로 이으면 걸쳐서 표시", syntax: "Note over A,B: 설명" },
  { key: "left of", name: "왼쪽", meaning: "참여자 왼쪽에 표시", syntax: "Note left of A: 설명" },
  { key: "right of", name: "오른쪽", meaning: "참여자 오른쪽에 표시", syntax: "Note right of A: 설명" },
];

// ---------- ERD ----------

export interface Cardinality extends Guide {
  key: string;
  /** 왼쪽(A 쪽) 기호 */
  left: string;
  /** 오른쪽(B 쪽) 기호 */
  right: string;
}

export const ERD_CARDINALITIES: Cardinality[] = [
  { key: "zeroOrOne", left: "|o", right: "o|", name: "0 또는 1", meaning: "없을 수 있음, 있으면 하나", syntax: "|o / o|" },
  { key: "exactlyOne", left: "||", right: "||", name: "정확히 1", meaning: "반드시 하나", syntax: "|| / ||" },
  { key: "zeroOrMore", left: "}o", right: "o{", name: "0 이상", meaning: "없거나 여러 개", syntax: "}o / o{" },
  { key: "oneOrMore", left: "}|", right: "|{", name: "1 이상", meaning: "최소 하나", syntax: "}| / |{" },
];

export const ERD_LINES: (Guide & { key: string; line: string })[] = [
  { key: "identifying", line: "--", name: "식별 관계", meaning: "자식이 부모 키 없이는 존재할 수 없음 (실선)", syntax: "A ||--o{ B" },
  { key: "nonIdentifying", line: "..", name: "비식별 관계", meaning: "자식이 독립적으로 존재 가능 (점선)", syntax: "A ||..o{ B" },
];

export const ERD_PRESETS: (Guide & { key: string; left: string; right: string })[] = [
  { key: "1:1", left: "exactlyOne", right: "exactlyOne", name: "1:1", meaning: "예: 사용자 – 프로필", syntax: "A ||--|| B" },
  { key: "1:N", left: "exactlyOne", right: "zeroOrMore", name: "1:N", meaning: "B가 없을 수 있음. 예: 고객 – 주문", syntax: "A ||--o{ B" },
  { key: "1:N+", left: "exactlyOne", right: "oneOrMore", name: "1:N (필수)", meaning: "B가 최소 1개. 예: 주문 – 주문항목", syntax: "A ||--|{ B" },
  { key: "N:M", left: "zeroOrMore", right: "zeroOrMore", name: "N:M", meaning: "예: 학생 – 강의", syntax: "A }o--o{ B" },
];

export const ERD_KEYS: (Guide & { key: "PK" | "FK" | "UK" })[] = [
  { key: "PK", name: "PK", meaning: "기본 키: 행을 고유하게 식별", syntax: "string id PK" },
  { key: "FK", name: "FK", meaning: "외래 키: 다른 엔티티를 참조", syntax: "string user_id FK" },
  { key: "UK", name: "UK", meaning: "고유 키: 중복 불가", syntax: "string email UK" },
];

// ---------- State ----------

export const STATE_KINDS: (Guide & { key: "state" | "choice" | "fork" | "join" | "composite" })[] = [
  { key: "state", name: "상태", meaning: "시스템이 머무는 단계 (예: 대기, 처리 중)", syntax: "S1 : 설명" },
  { key: "choice", name: "선택", meaning: "조건에 따라 갈라지는 분기점", syntax: "state C <<choice>>" },
  { key: "fork", name: "분기", meaning: "하나의 흐름이 동시에 진행되는 여러 흐름으로 나뉨", syntax: "state F <<fork>>" },
  { key: "join", name: "합류", meaning: "동시에 진행되던 흐름이 하나로 합쳐짐", syntax: "state J <<join>>" },
  { key: "composite", name: "복합 상태", meaning: "안에 하위 상태를 가진 상태", syntax: "state S { ... }" },
];

export const STATE_TRANSITION: Guide = {
  name: "전이",
  meaning: "이벤트나 조건이 생기면 상태가 바뀜. 라벨에는 이벤트/조건을 적음",
  syntax: "S1 --> S2 : 이벤트",
};

export const STATE_START_END: Guide = {
  name: "시작 / 종료",
  meaning: "[*] 가 화살표 앞에 있으면 시작, 뒤에 있으면 종료",
  syntax: "[*] --> S1 / S1 --> [*]",
};

export const STATE_NOTE_POSITIONS: (Guide & { key: string })[] = [
  { key: "left of", name: "왼쪽", meaning: "상태 왼쪽에 설명 표시", syntax: "note left of S1 : 설명" },
  { key: "right of", name: "오른쪽", meaning: "상태 오른쪽에 설명 표시", syntax: "note right of S1 : 설명" },
];

// ---------- Timeline ----------

export const TIMELINE_GUIDES = {
  title: { name: "제목", meaning: "타임라인 전체 제목", syntax: "title 프로젝트 일정" },
  section: { name: "구간", meaning: "여러 시점을 묶는 시대/단계. 같은 구간은 같은 색으로 표시", syntax: "section 준비" },
  period: { name: "시점", meaning: "연도, 날짜, 단계 이름 등 시간 축의 한 지점", syntax: "2024 : 사건" },
  event: { name: "사건", meaning: "그 시점에 일어난 일. 한 시점에 여러 개 가능", syntax: "2024 : 사건1 : 사건2" },
} satisfies Record<string, Guide>;

// ---------- Packet ----------

export const PACKET_FORMS: (Guide & { key: "bits" | "range" })[] = [
  { key: "bits", name: "비트 수", meaning: "이전 필드 바로 다음부터 n비트를 차지", syntax: '+16: "Source Port"' },
  { key: "range", name: "비트 범위", meaning: "a번 비트부터 b번 비트까지 직접 지정", syntax: '0-15: "Source Port"' },
];

export const PACKET_PRESETS: (Guide & { key: string; bits: number })[] = [
  { key: "1", bits: 1, name: "1비트", meaning: "플래그 (켜짐/꺼짐)", syntax: '+1: "SYN"' },
  { key: "4", bits: 4, name: "4비트", meaning: "버전, 길이 등 작은 값", syntax: '+4: "Version"' },
  { key: "8", bits: 8, name: "8비트", meaning: "1바이트 (TTL, 프로토콜 번호 등)", syntax: '+8: "TTL"' },
  { key: "16", bits: 16, name: "16비트", meaning: "2바이트 (포트 번호, 체크섬 등)", syntax: '+16: "Checksum"' },
  { key: "32", bits: 32, name: "32비트", meaning: "4바이트 (IPv4 주소, 시퀀스 번호 등)", syntax: '+32: "Source Address"' },
];

export const PACKET_TITLE: Guide = { name: "제목", meaning: "패킷 구조 전체 제목", syntax: "title TCP 헤더" };

// ---------- Git Graph ----------

export const GIT_DIRECTIONS: (Guide & { key: "LR" | "TB" | "BT" })[] = [
  { key: "LR", name: "LR", meaning: "왼쪽에서 오른쪽으로 (기본)", syntax: "gitGraph" },
  { key: "TB", name: "TB", meaning: "위에서 아래로", syntax: "gitGraph TB:" },
  { key: "BT", name: "BT", meaning: "아래에서 위로", syntax: "gitGraph BT:" },
];

export const GIT_COMMIT_TYPES: (Guide & { key: "NORMAL" | "REVERSE" | "HIGHLIGHT" })[] = [
  { key: "NORMAL", name: "일반", meaning: "보통 커밋", syntax: "commit" },
  { key: "REVERSE", name: "되돌림", meaning: "이전 변경을 되돌린 커밋 (revert). X 표시", syntax: "commit type: REVERSE" },
  { key: "HIGHLIGHT", name: "강조", meaning: "눈여겨볼 커밋. 사각형으로 표시", syntax: "commit type: HIGHLIGHT" },
];

export const GIT_GUIDES = {
  commit: { name: "커밋", meaning: "현재 브랜치에 변경을 기록. id를 적어 두면 미리보기와 시작 커밋 목록에서 알아보기 쉬움", syntax: 'commit id: "로그인 추가" tag: "v1.0"' },
  branch: { name: "브랜치 만들기", meaning: "현재 위치나 고른 커밋에서 새 브랜치를 만들고 바로 그 브랜치로 이동", syntax: "branch develop" },
  checkout: { name: "브랜치 이동", meaning: "이후 커밋이 올라갈 브랜치를 바꿈", syntax: "checkout main" },
  merge: { name: "병합", meaning: "다른 브랜치를 현재 브랜치로 합침. 합칠 브랜치에 새 커밋이 있어야 함", syntax: "merge develop" },
  tag: { name: "태그", meaning: "버전 등 커밋에 붙이는 이름표", syntax: 'commit tag: "v1.0"' },
} satisfies Record<string, Guide>;

// ---------- Gantt ----------

export const GANTT_GUIDES = {
  title: { name: "제목", meaning: "일정표 전체 제목", syntax: "title 프로젝트 일정" },
  weekends: { name: "주말 제외", meaning: "토·일요일은 작업 기간에 세지 않음 (회색으로 표시)", syntax: "excludes weekends" },
  section: { name: "구간", meaning: "작업을 묶는 단계. 같은 이름은 한 구간으로 그려짐", syntax: "section 개발" },
  task: { name: "작업", meaning: "시작과 기간(또는 끝나는 날짜)이 있는 일. id를 적어 두면 다른 작업을 그 뒤에 시작하게 할 수 있음", syntax: "API 개발 :api, 2026-01-05, 5d" },
} satisfies Record<string, Guide>;

export const GANTT_STATUSES: (Guide & { key: "planned" | "active" | "done" })[] = [
  { key: "planned", name: "예정", meaning: "아직 시작하지 않은 작업", syntax: "작업 :3d" },
  { key: "active", name: "진행 중", meaning: "지금 하고 있는 작업. 진하게 표시", syntax: "작업 :active, 3d" },
  { key: "done", name: "완료", meaning: "끝난 작업. 회색으로 표시", syntax: "작업 :done, 3d" },
];

export const GANTT_MARKS: (Guide & { key: "normal" | "crit" | "milestone" })[] = [
  { key: "normal", name: "일반", meaning: "보통 작업", syntax: "작업 :3d" },
  { key: "crit", name: "중요", meaning: "놓치면 안 되는 작업. 빨간색으로 표시", syntax: "작업 :crit, 3d" },
  { key: "milestone", name: "마일스톤", meaning: "한 시점의 이정표. 마름모로 표시", syntax: "출시 :milestone, 2026-02-01, 0d" },
];

export const GANTT_STARTS: (Guide & { key: "prev" | "date" | "after" })[] = [
  { key: "prev", name: "앞 작업 뒤", meaning: "바로 위 줄의 작업이 끝나면 시작", syntax: "작업 :3d" },
  { key: "date", name: "날짜", meaning: "정한 날짜에 시작", syntax: "작업 :2026-01-05, 3d" },
  { key: "after", name: "다른 작업 뒤", meaning: "id를 지정한 작업이 끝나면 시작", syntax: "작업 :after api, 3d" },
];

export const GANTT_WEEKENDS: (Guide & { key: "include" | "exclude" })[] = [
  { key: "include", name: "포함", meaning: "토·일요일도 기간에 셈", syntax: "(excludes 줄 없음)" },
  { key: "exclude", name: "제외", meaning: "토·일요일은 기간에 세지 않음", syntax: "excludes weekends" },
];
