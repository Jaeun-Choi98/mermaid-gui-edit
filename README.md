# Mermaid GUI Edit

Mermaid 문법을 몰라도 다이어그램을 그릴 수 있는 웹 편집기입니다.
팔레트에서 요소를 추가하거나 미리보기에서 요소를 클릭해 수정하면 Mermaid 코드가 만들어지고, 코드를 직접 고치면 미리보기가 바로 바뀝니다.

인터넷이 차단된 폐쇄망에서 동작하도록 만들었습니다. 외부 CDN이나 외부 네트워크 호출 없이 모든 에셋이 빌드 결과물에 포함됩니다.

## 주요 기능

- **지원 차트**: Flowchart, Sequence, ERD, State, Timeline, Packet, Git Graph, Gantt
- **요소 추가 팔레트**: 도형·화살표·관계 기호마다 주로 쓰는 용도를 툴팁으로 안내합니다. (예: 원통형 노드 → 데이터베이스)
- **미리보기에서 바로 수정**: 노드·연결선·메시지 등을 클릭하면 "요소 수정" 탭에서 값을 바꿀 수 있습니다.
- **요소 삭제**: 선택한 요소를 "요소 수정" 탭의 "삭제" 버튼으로 지웁니다. 확인 창에서 함께 지워지는 연결 개수를 알려 주고, 연결만 지우면 양쪽 노드는 남습니다.
- **연결하기**: 노드를 선택하고 "연결하기" → 대상 노드를 클릭하면 연결이 생기고, 선 종류(실선/점선/굵은/화살표 없음)와 라벨을 고를 수 있습니다.
- **코드 편집 + 실시간 미리보기**: 미리보기와 코드 사이 구분선을 끌어 너비 조절, 미리보기 확대/축소(Ctrl/⌘ + 휠)
- **내보내기**: PNG, PDF(이미지 기반), JSON(현재 다이어그램 / 전체)
  - PNG: 배율 1~4배 선택 (기본 2배). 배율별 결과 크기를 보여 주고, 브라우저가 그릴 수 없을 만큼 큰 배율은 고를 수 없습니다.
  - PDF: 용지(다이어그램 크기 / A4 / A3)와 방향(자동 / 세로 / 가로) 선택. A4·A3는 여백 안에 비율을 유지해 맞추고, 용지보다 작은 다이어그램은 키우지 않습니다.
- **가져오기**: JSON 파일을 새 다이어그램으로 추가 (기존 다이어그램을 덮어쓰지 않음)
- **MD 뷰어**: 사이드바의 "MD 뷰어" 탭에서 내 PC의 `.md` 파일을 열거나 끌어다 놓으면 문서를 보여 주고, ```` ```mermaid ```` 코드 블록은 다이어그램으로 그립니다. "편집"을 누르면 왼쪽에 원문, 오른쪽에 미리보기가 나오고, "저장"(Ctrl/⌘+S)하면 연 파일에 덮어씁니다. 바꾼 내용이 있을 때 취소(Esc)하면 버릴지 묻습니다. "새로 작성"으로 빈 문서를 만들 수도 있으며, 처음 저장할 때 저장할 위치와 이름을 고르고 그다음부터는 그 파일에 덮어씁니다. 파일은 서버에 저장되지 않습니다. MD 뷰어 밖(다이어그램 화면, 사이드바 등)에 파일을 떨어뜨리면 브라우저가 그 파일을 열면서 편집 중인 내용을 잃지 않도록 무시합니다.
- **로그인 / 사용자별 관리**: 계정마다 자기 다이어그램만 보입니다. 로그인 화면과 편집 화면에서 사용자 목록을 보고 다른 사용자로 전환할 수 있습니다.

| 차트 | 클릭으로 수정 | 연결하기 | 삭제할 때 함께 지워지는 것 |
| --- | --- | --- | --- |
| Flowchart | 노드 도형·텍스트, 연결선 종류·라벨 | 화살표 | 노드: 이어진 연결, `style`/`click`/`class` 지정 |
| Sequence | 참여자 종류·이름, 메시지 종류·활성화·내용, 노트 | 메시지 | 참여자: 주고받는 메시지, `activate`/`deactivate`, 노트 (`over A,B` 노트는 대상에서만 뺌) |
| ERD | 엔티티 이름·속성, 관계 개수 기호·관계선·이름 | 관계 | 엔티티: 속성 블록, 관계 |
| State | 상태 설명, 전이 라벨 | 전이 | 상태: 전이, 설명, 노트 (복합 상태는 `{ }` 블록 전체) |
| Timeline | 구간·시점·사건 텍스트 | - | 구간: 제목만 (안의 시점은 남음) / 시점: 그 사건 |
| Packet | 필드 이름, 비트 수/범위 | - | 뒤에 오는 `시작-끝` 필드의 비트 번호를 당김 |
| Git Graph | 커밋 id·종류·태그, 브랜치 이름(기본 브랜치 포함) | - | 브랜치: 그 브랜치의 커밋, 그 브랜치를 합치는 병합 |
| Gantt | 작업 이름·id·상태·표시·시작·기간, 구간 이름 | - | 구간: 그 안의 작업 / 작업: 그 줄만 |

## 기술 스택

| 구분 | 사용 |
| --- | --- |
| 백엔드 | Go 1.24, Gin, go-ini, [Jaeun-Choi98/modules](https://github.com/Jaeun-Choi98/modules) `logger` |
| 프론트엔드 | React 19, TypeScript (strict), Vite, CSS Modules |
| 다이어그램 | [mermaid](https://www.npmjs.com/package/mermaid), PDF 생성 [jspdf](https://www.npmjs.com/package/jspdf) |
| MD 뷰어 | [marked](https://www.npmjs.com/package/marked)(마크다운 변환), [dompurify](https://www.npmjs.com/package/dompurify)(HTML 정리) |
| 저장소 | JSON 파일 (다이어그램 1개 = 파일 1개) |

폴더 구조는 [app-folder-template](https://github.com/Jaeun-Choi98/app-folder-template)의 `go/gin` 구조를 따릅니다.

## 실행 방법

### 준비

- Go 1.24 이상
- Node.js 20.19 이상 (프론트엔드를 다시 빌드할 때만 필요)

빌드된 프론트엔드(`cmd/server/build/`)가 저장소에 포함되어 있어서, 서버만 실행할 때는 Node.js가 없어도 됩니다.

### 1. 설정 파일

```bash
cp example.env.ini cmd/server/env.ini
```

### 2. 로그인 계정 등록

계정은 설정 파일이 아니라 코드 [`internal/config/users.go`](internal/config/users.go)에 있습니다. 계정을 추가·삭제·변경하면 다시 빌드해야 합니다.

```go
var users = []User{
	{ID: "admin", PasswordHash: "<비밀번호 SHA-256>"},
	{ID: "user2", PasswordHash: "<비밀번호 SHA-256>"},
}
```

비밀번호 해시 만들기:

```bash
printf '%s' '비밀번호' | shasum -a 256    # macOS
printf '%s' '비밀번호' | sha256sum        # Linux
```

> ⚠ 저장소에 들어 있는 계정(`admin`, `user2`)은 테스트용입니다. 실제로 쓰기 전에 반드시 바꿔 주세요.

- 첫 번째 계정이 소유자 정보가 없는 기존 다이어그램을 갖습니다.
- 계정 목록이 비었거나, 해시가 SHA-256 형식(16진수 64자리)이 아니거나, 아이디가 중복되면 서버가 시작되지 않습니다.

### 3. 서버 실행

서버는 `cmd/server/`에서 실행해야 합니다. (`env.ini`, `data/`, `log/`를 상대 경로로 찾습니다.)

```bash
cd cmd/server
go run .
# 또는
go build -o main . && ./main
```

브라우저에서 `http://localhost:8080` 으로 접속합니다.

### 프론트엔드 개발

```bash
cd web
npm install
npm run dev        # http://localhost:5173, /api 요청은 localhost:8080 으로 전달
npm run build      # 타입 검사 후 cmd/server/build/ 에 빌드
```

개발 서버를 쓸 때도 Go 서버(8080)를 함께 실행해야 합니다.

## 설정 (`env.ini`)

| 섹션 | 키 | 설명 | example.env.ini 값 |
| --- | --- | --- | --- |
| `REST` | `IP`, `PORT` | 서버 주소 (IP를 비우면 모든 인터페이스) | `8080` |
| `REST` | `CORS` | 허용할 오리진 (개발 서버용) | `localhost:5173` |
| `REST` | `TLS`, `SSLCERT`, `SSLKEY`, `CACERT` | `TLS=1`이면 HTTPS (세션 쿠키에 `Secure` 적용) | `0` |
| `DEPLOY_STAGE` | `MODE` | `0`: 테스트(한 번 실행), `1`: 제품(비정상 종료 시 자동 재시작) | `0` |
| `LOG` | `LEVEL`, `DUMP` | 로그 레벨(DEBUG/INFO/WARN/ERROR), 요청 덤프 여부 | `INFO`, `false` |
| `STORAGE` | `DIR` | 다이어그램 JSON 파일 저장 폴더 | `./data` |
| `AUTH` | `SESSION_HOURS` | 로그인 유지 시간(시간) | `12` |

## 로그인과 세션

- 로그인하면 서버 메모리에 세션을 만들고 `HttpOnly` 쿠키(`session`)로 전달합니다.
- 서버를 재시작하면 세션이 사라져 다시 로그인해야 합니다.
- 편집 중에 세션이 만료되면 편집 내용을 유지한 채 "다시 로그인" 창이 뜹니다.
- 다른 사용자로 전환하면 이전 사용자의 세션은 종료됩니다.
- 비밀번호는 솔트 없는 SHA-256으로 비교하고 로그인 시도 횟수를 제한하지 않으므로, 충분히 긴 비밀번호를 쓰는 것을 권장합니다.

## 데이터 저장

- 다이어그램은 `STORAGE.DIR`(기본 `cmd/server/data/`)에 `<id>.json` 파일로 저장됩니다.
- 쓰는 도중 종료돼도 기존 파일이 깨지지 않도록 임시 파일에 쓴 뒤 교체합니다.
- 백업은 이 폴더를 복사하거나, 화면의 "전체 내보내기"로 받은 JSON을 보관하면 됩니다.

```json
{
  "id": "41c24e8c-6b95-4f0f-b157-759e5b9ddb02",
  "owner": "admin",
  "title": "주문 ERD",
  "type": "erd",
  "code": "erDiagram\n    CUSTOMER ||--o{ ORDER : \"주문한다\"\n",
  "createdAt": "2026-11-26T12:45:25+09:00",
  "updatedAt": "2026-11-26T12:45:25+09:00"
}
```

`type`: `flowchart`, `sequence`, `erd`, `state`, `timeline`, `packet`, `gitgraph`, `gantt`

## API

모든 응답은 `{ "result": number, "data": ... }` 형식입니다. `result`가 `0`이면 성공입니다.

| 메서드 | 경로 | 설명 | 로그인 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 로그인 `{ id, password }` | |
| POST | `/api/auth/logout` | 로그아웃 | |
| GET | `/api/auth/me` | 현재 사용자 (로그인 전이면 `data: null`) | |
| GET | `/api/auth/users` | 계정 아이디 목록 | |
| GET | `/api/diagrams` | 내 다이어그램 목록 (코드 제외) | 필요 |
| POST | `/api/diagrams` | 생성 `{ title, type, code }` | 필요 |
| GET | `/api/diagrams/:id` | 조회 | 필요 |
| PUT | `/api/diagrams/:id` | 수정 `{ title, type, code }` | 필요 |
| DELETE | `/api/diagrams/:id` | 삭제 | 필요 |
| GET | `/api/diagrams/export` | 내 다이어그램 전체 (코드 포함) | 필요 |
| POST | `/api/diagrams/import` | `[{ title, type, code }, ...]`를 새 다이어그램으로 추가 | 필요 |

| result | 의미 | HTTP |
| --- | --- | --- |
| 0 | 성공 | 200 |
| 1 | 서버 오류 | 500 |
| 5 | 입력값 오류 | 400 |
| 6 | 로그인 필요 (세션 없음/만료) | 401 |
| 7 | 다이어그램 없음 (다른 사용자의 다이어그램 포함) | 404 |
| 100 | 아이디 또는 비밀번호 불일치 | 401 |

제한: 제목 100자, 코드 200KB, 가져오기 1회 1,000개.

## 폴더 구조

```
cmd/server/            진입점(main.go), env.ini, build/(프론트 빌드 결과물), data/
internal/
├── app/               시작/종료 순서
├── config/            env.ini 로더, users.go(로그인 계정)
├── container/         의존성 조립
├── db/                entity, db-handler/jsonfile(JSON 파일 저장소)
├── infra/cache/       메모리 세션 저장소
├── service/           api-service(다이어그램), auth-service(로그인)
└── transport/http-rest/  controller, middleware, request, response
web/src/
├── api/               fetch 래퍼, API 호출
├── components/        미리보기, 팔레트, 요소 수정(inspector), MD 뷰어, 다이얼로그 등
├── pages/             편집 화면, 로그인 화면
├── styles/            tokens.css(디자인 토큰), global.css
├── types/
└── utils/             Mermaid 코드 파서/수정(models/), 내보내기
```

## 알려진 제한

- **PDF**: 한글 폰트를 넣지 않고 이미지로 만든 PDF라 텍스트를 선택·검색할 수 없습니다. 아주 큰 다이어그램은 한 페이지에 줄여 넣으므로 A4·A3에서는 글자가 작아질 수 있습니다.
- **클릭 수정 대응**: 미리보기 요소와 코드는 순서로 대응시킵니다. 이 앱이 만드는 문법과 흔히 쓰는 문법에서는 정확하지만, 특이하게 직접 쓴 문법(예: `A@{ shape: ... }`, 단어로 쓴 ERD 관계)에서는 다른 요소가 선택될 수 있습니다.
- **클릭 수정 미지원**: Sequence의 loop/alt 블록, State의 노트는 코드에서 수정해야 합니다.
- **Flowchart `A & B --> C`**: 묶어 쓴 연결 하나를 바꾸면 같은 줄의 다른 연결에도 적용됩니다. 이런 연결과 그 연결에 포함된 노드는 화면에서 삭제할 수 없어 코드에서 지워야 합니다.
- **삭제 미지원**: State의 시작/종료(`[*]`)는 화면에서 삭제할 수 없습니다.
- **Git Graph**: 줄 순서가 곧 브랜치 흐름이라 팔레트로 추가하는 줄은 커서 위치가 아니라 코드 맨 끝에 들어갑니다. 브랜치 만들기에서 "시작 커밋"을 고르면 그 커밋 줄 바로 뒤에 `branch`와 원래 브랜치로 돌아가는 `checkout` 줄을 넣고, 코드 끝에 새 브랜치로 이동하는 줄을 붙여 이어서 추가하는 커밋이 그 커밋에서 이어지게 합니다. 기본 브랜치(`main`) 이름을 바꾸면 코드 맨 위에 `%%{init: {"gitGraph": {"mainBranchName": "…"}}}%%` 줄이 생기고(이미 frontmatter 등에 설정이 있으면 그 값을 바꿈), `main`으로 되돌리면 그 줄을 뺍니다. 체리픽은 요소 추가에서 뺐지만, 코드에 있는 `cherry-pick` 줄은 그대로 읽고 수정·검사합니다. 기본 브랜치, 다른 곳에서 체리픽하는 커밋, 다른 브랜치를 만든 브랜치는 화면에서 삭제할 수 없습니다. Mermaid가 그리지 못하는 줄(이미 있는 브랜치를 다시 `branch`, 없는 브랜치로 `checkout`, 새 커밋이 없는 브랜치 병합, 겹치는 병합 id, 가져올 수 없는 `cherry-pick` 등)은 요소 추가 목록에서 고를 수 없고, 커밋·브랜치를 지워 생기면 함께 정리합니다. 코드를 직접 고쳐 생기면 미리보기 위에 줄마다 이유와 "자동 정리" 버튼이 나옵니다. 자동 정리는 겹치는 `branch`를 `checkout`으로, 없는 `checkout`을 `branch`로 바꾸고, 겹치는 병합 id는 빼고, 나머지 문제 줄은 지웁니다.
- **Gantt**: 작업 id를 바꾸면 그 id를 가리키는 `after`/`until`도 함께 바꿉니다. 다른 작업이 `after`/`until`로 가리키는 작업(과 그런 작업이 든 구간)은 화면에서 삭제할 수 없습니다. 지우면 Mermaid가 가리키던 작업의 시작을 오늘 날짜로 바꿔 일정이 틀어지기 때문입니다. id를 쓰는 작업은 시작(날짜나 다른 작업 뒤)도 정해야 합니다. 날짜 선택 칸은 `dateFormat`이 `YYYY-MM-DD`일 때만 나오고, 다른 형식이면 그 형식대로 직접 입력합니다. 코드에 잘못된 날짜를 직접 쓰면 미리보기에 Mermaid 오류가 나며 따로 안내하지 않습니다.
- **Sequence 활성화**: 메시지나 참여자를 삭제하거나 요소 수정에서 활성화를 바꾸면 짝이 없어진 `-`와 `deactivate` 줄을 자동으로 정리합니다. 요소 수정과 요소 추가 탭에서는 보내는 쪽이 그 위치에서 활성화되어 있지 않거나 뒤쪽 짝을 깨뜨리면 "보내는 쪽 비활성화"를 쓸 수 없게 막습니다. 코드를 직접 고쳐 짝이 맞지 않으면 미리보기 위에 문제가 되는 줄 번호와 "자동 정리" 버튼이 나오고, 버튼을 누르면 짝이 없는 `-`와 `deactivate` 줄만 정리합니다.
- **되돌리기 없음**: 삭제를 되돌리는 기능은 없습니다. 저장하기 전이라면 저장하지 않고 다시 열면 됩니다.
- **라벨 렌더링**: PNG/PDF 내보내기를 위해 Mermaid 라벨을 SVG 텍스트로 그립니다(`htmlLabels: false`). 긴 라벨의 줄바꿈이 Mermaid 기본 렌더링과 다를 수 있습니다.
- **사용자 전환과 탭**: 같은 브라우저의 다른 탭은 세션 쿠키를 공유하므로, 한 탭에서 사용자를 전환하면 다른 탭도 새 사용자로 요청합니다.
- **MD 뷰어**: 폐쇄망이라 이미지는 불러오지 않고 대체 텍스트만 보여 줍니다. `<script>`, `<iframe>`, `style` 속성 같은 HTML은 제거됩니다. 2MB보다 큰 파일은 열 수 없습니다. 원래 파일에 덮어쓰기는 Chrome·Edge에서 "파일 열기"나 끌어다 놓기로 연 파일만 되고(File System Access API), 처음 저장할 때 브라우저가 쓰기 권한을 묻습니다. 새 문서의 저장 위치 고르기도 마찬가지입니다. 이 기능들은 https 또는 `localhost`로 접속했을 때만 동작하므로, `http://IP주소`로 접속하면 덮어쓰거나 위치를 고르지 않고 같은 이름의 파일(새 문서는 `새 문서.md`)로 내려받습니다. 저장할 때마다 덮어쓸지 따로 묻지는 않습니다.
- **`/log-config`**: 로그 레벨 변경 엔드포인트는 로그인 없이 접근할 수 있습니다.
