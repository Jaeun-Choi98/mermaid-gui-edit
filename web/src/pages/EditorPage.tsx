import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, JSX } from "react";
import {
  createDiagram,
  deleteDiagram,
  exportDiagrams,
  getDiagram,
  importDiagrams,
  listDiagrams,
  updateDiagram,
} from "../api/diagrams";
import type { UserInfo } from "../api/auth";
import { errorMessage } from "../api/client";
import { ConfirmDialog } from "../components/Dialog";
import { DiagramList } from "../components/DiagramList";
import { ExportDialog } from "../components/ExportDialog";
import type { ExportKind } from "../components/ExportDialog";
import type { ListState } from "../components/DiagramList";
import { Inspector } from "../components/inspector/Inspector";
import { MarkdownViewer } from "../components/MarkdownViewer";
import { MermaidPreview } from "../components/MermaidPreview";
import { NewDiagramDialog } from "../components/NewDiagramDialog";
import { SwitchUserDialog } from "../components/SwitchUserDialog";
import { UserManageDialog } from "../components/UserManageDialog";
import { ErdPalette } from "../components/palette/ErdPalette";
import { FlowchartPalette } from "../components/palette/FlowchartPalette";
import { GanttPalette } from "../components/palette/GanttPalette";
import { GitGraphPalette } from "../components/palette/GitGraphPalette";
import { PacketPalette } from "../components/palette/PacketPalette";
import { SequencePalette } from "../components/palette/SequencePalette";
import { StatePalette } from "../components/palette/StatePalette";
import { TimelinePalette } from "../components/palette/TimelinePalette";
import type { PaletteProps } from "../components/palette/types";
import { Splitter } from "../components/Splitter";
import { DIAGRAM_TYPE_LABEL } from "../types/diagram";
import type { DiagramDetail, DiagramInput, DiagramSummary, DiagramType } from "../types/diagram";
import { sameSelection } from "../types/selection";
import type { Selection } from "../types/selection";
import { downloadJson, safeFileName } from "../utils/exportDiagram";
import { formatDateTime } from "../utils/format";
import { canConnect, connect } from "../utils/models/connect";
import { fixGitIssues, gitIssues } from "../utils/models/gitgraph";
import { fixActivations, unmatchedActivationLines } from "../utils/models/sequence";
import { insertLines, TEMPLATE_CODE } from "../utils/mermaidCode";
import { handleCodeKey } from "../utils/codeKeys";
import styles from "./EditorPage.module.css";

type DetailState =
  | { status: "none" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; saved: DiagramDetail };

type Notice = { kind: "ok" | "error" | "busy"; message: string } | null;

const PALETTES: Record<DiagramType, (props: PaletteProps) => JSX.Element> = {
  flowchart: FlowchartPalette,
  sequence: SequencePalette,
  erd: ErdPalette,
  state: StatePalette,
  timeline: TimelinePalette,
  packet: PacketPalette,
  gitgraph: GitGraphPalette,
  gantt: GanttPalette,
};

const PALETTE_WIDTH = 320;
const MIN_PANEL = 240;
const DEFAULT_CODE_WIDTH = 420;

function readIdFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get("id");
}

function writeIdToUrl(id: string | null) {
  const url = id ? `?id=${encodeURIComponent(id)}` : window.location.pathname;
  window.history.replaceState(null, "", url);
}

function toSummary(d: DiagramDetail): DiagramSummary {
  return { id: d.id, title: d.title, type: d.type, updatedAt: d.updatedAt };
}

function upsertSorted(items: DiagramSummary[], d: DiagramSummary): DiagramSummary[] {
  return [d, ...items.filter((x) => x.id !== d.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** 가져오기 파일 내용을 검사한다. 다이어그램 하나(객체) 또는 여러 개(배열)를 받는다. */
function parseImportFile(text: string): DiagramInput[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(data) ? data : [data];
  const items: DiagramInput[] = [];
  for (const it of list) {
    if (typeof it !== "object" || it === null) return null;
    const { title, type, code } = it as Record<string, unknown>;
    if (typeof title !== "string" || typeof type !== "string" || typeof code !== "string") return null;
    if (!(type in DIAGRAM_TYPE_LABEL)) return null;
    items.push({ title, type: type as DiagramType, code });
  }
  return items.length ? items : null;
}

function NoticeText({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <span className={notice.kind === "error" ? styles.errorText : styles.statusText} role="status">
      {notice.message}
    </span>
  );
}

interface EditorPageProps {
  user: UserInfo;
  /** 실패하면 에러를 던진다. */
  onLogout: () => Promise<void>;
  /** 다른 사용자로 로그인에 성공했을 때 */
  onSwitchUser: (user: UserInfo) => void;
}

export function EditorPage({ user, onLogout, onSwitchUser }: EditorPageProps) {
  // ---------- 목록 ----------
  const [list, setList] = useState<ListState>({ status: "loading" });

  const loadList = useCallback(() => {
    setList({ status: "loading" });
    listDiagrams()
      .then((items) => setList({ status: "ok", items }))
      .catch((err: unknown) => setList({ status: "error", message: errorMessage(err) }));
  }, []);

  useEffect(loadList, [loadList]);

  const updateListItems = (fn: (items: DiagramSummary[]) => DiagramSummary[]) =>
    setList((s) => (s.status === "ok" ? { status: "ok", items: fn(s.items) } : s));

  // ---------- 선택 / 상세 ----------
  const [selectedId, setSelectedId] = useState<string | null>(readIdFromUrl);
  const [detail, setDetail] = useState<DetailState>({ status: "none" });
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // 미리보기에서 선택한 요소 / 연결하기
  const [selection, setSelection] = useState<Selection | null>(null);
  const [connectFrom, setConnectFrom] = useState<Selection | null>(null);
  const [tab, setTab] = useState<"add" | "edit">("add");

  useEffect(() => {
    writeIdToUrl(selectedId);
    setSelection(null);
    setConnectFrom(null);
    setTab("add");
    if (!selectedId) {
      setDetail({ status: "none" });
      return;
    }
    let cancelled = false;
    setDetail({ status: "loading" });
    getDiagram(selectedId)
      .then((d) => {
        if (cancelled) return;
        setDetail({ status: "ok", saved: d });
        setTitle(d.title);
        setCode(d.code);
      })
      .catch((err: unknown) => {
        if (!cancelled) setDetail({ status: "error", message: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, reloadKey]);

  const saved = detail.status === "ok" ? detail.saved : null;
  const dirty = saved !== null && (title !== saved.title || code !== saved.code);

  // 저장하지 않고 나가려 할 때 경고
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // 다른 다이어그램으로 이동 (변경사항이 있으면 확인)
  const [pendingSelect, setPendingSelect] = useState<{ id: string | null } | null>(null);
  /** 메인 화면: 다이어그램 편집 / md 뷰어 */
  const [view, setView] = useState<"diagram" | "markdown">("diagram");

  const requestSelect = (id: string | null) => {
    setView("diagram");
    if (id === selectedId) return;
    if (dirty) {
      setPendingSelect({ id });
      return;
    }
    setSelectedId(id);
  };

  // ---------- 저장 ----------
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<Notice>(null);
  const titleError = title.trim() === "" ? "제목을 입력해 주세요." : "";

  const save = useCallback(async () => {
    if (!saved || saving || titleError) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      const d = await updateDiagram(saved.id, { title: title.trim(), type: saved.type, code });
      setDetail({ status: "ok", saved: d });
      setTitle(d.title);
      updateListItems((items) => upsertSorted(items, toSummary(d)));
      setSaveStatus({ kind: "ok", message: "저장되었습니다." });
    } catch (err) {
      setSaveStatus({ kind: "error", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }, [saved, saving, titleError, title, code]);

  // 완료 문구는 잠시 뒤 지운다.
  useEffect(() => {
    if (saveStatus?.kind !== "ok") return;
    const t = window.setTimeout(() => setSaveStatus(null), 2000);
    return () => window.clearTimeout(t);
  }, [saveStatus]);

  // 단축키: Ctrl/⌘+S 저장, Esc 연결하기 취소 (MD 뷰어에서는 저장하지 않는다)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (view === "diagram") void save();
      } else if (e.key === "Escape" && connectFrom) {
        setConnectFrom(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [save, connectFrom, view]);

  // ---------- 새 다이어그램 ----------
  const [newOpen, setNewOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const create = async (newTitle: string, type: DiagramType) => {
    setCreating(true);
    setCreateError("");
    try {
      const d = await createDiagram({ title: newTitle, type, code: TEMPLATE_CODE[type] });
      updateListItems((items) => upsertSorted(items, toSummary(d)));
      setNewOpen(false);
      setSaveStatus(null);
      setSelectedId(d.id);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const openNew = () => {
    setView("diagram");
    if (dirty) {
      setPendingSelect({ id: null });
      return;
    }
    setCreateError("");
    setNewOpen(true);
  };

  // ---------- 삭제 ----------
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const remove = async () => {
    if (!saved) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteDiagram(saved.id);
      updateListItems((items) => items.filter((x) => x.id !== saved.id));
      setDeleteOpen(false);
      setSelectedId(null);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  // ---------- JSON 내보내기 / 가져오기 ----------
  const [fileNotice, setFileNotice] = useState<Notice>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportAll = async () => {
    setFileNotice({ kind: "busy", message: "내보내는 중입니다." });
    try {
      const all = await exportDiagrams();
      const stamp = formatDateTime(new Date().toISOString()).replace(/[-: ]/g, "");
      downloadJson(all, `mermaid-diagrams-${stamp}.json`);
      setFileNotice({ kind: "ok", message: `${all.length.toLocaleString()}개를 내보냈습니다.` });
    } catch (err) {
      setFileNotice({ kind: "error", message: errorMessage(err) });
    }
  };

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 파일을 다시 고를 수 있게 비운다.
    if (!file) return;
    setFileNotice({ kind: "busy", message: "가져오는 중입니다." });
    const items = parseImportFile(await file.text());
    if (!items) {
      setFileNotice({ kind: "error", message: "올바른 다이어그램 JSON 파일이 아닙니다." });
      return;
    }
    try {
      const created = await importDiagrams(items);
      for (const d of created) updateListItems((list) => upsertSorted(list, d));
      setFileNotice({ kind: "ok", message: `${created.length.toLocaleString()}개를 가져왔습니다.` });
    } catch (err) {
      setFileNotice({ kind: "error", message: errorMessage(err) });
    }
  };

  useEffect(() => {
    if (fileNotice?.kind !== "ok") return;
    const t = window.setTimeout(() => setFileNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [fileNotice]);

  // ---------- 이미지 / PDF 내보내기 ----------
  const [exportNotice, setExportNotice] = useState<Notice>(null);
  /** 열려 있는 내보내기 설정 창 (배율/용지 선택) */
  const [exportKind, setExportKind] = useState<ExportKind | null>(null);
  const openExport = (kind: ExportKind) => {
    setExportNotice(null);
    setExportKind(kind);
  };

  // ---------- 코드 편집 ----------
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  /** 사용자가 마지막으로 둔 커서 위치. 한 번도 건드리지 않았으면 null (맨 끝에 삽입) */
  const cursorRef = useRef<number | null>(null);
  const codeEscRef = useRef(false);

  useEffect(() => {
    cursorRef.current = null;
  }, [selectedId]);

  const insert = (snippet: string) => {
    const r = insertLines(code, snippet, cursorRef.current);
    setCode(r.code);
    cursorRef.current = r.cursor;
    requestAnimationFrame(() => textareaRef.current?.setSelectionRange(r.cursor, r.cursor));
  };

  // ---------- 미리보기 클릭 ----------
  const onPick = (sel: Selection | null) => {
    if (!saved) return;
    if (connectFrom) {
      if (sel?.kind === "node" && !sameSelection(sel, connectFrom)) {
        const r = connect(saved.type, code, connectFrom, sel);
        if (r) {
          setCode(r.code);
          // 새 연결을 선택해서 바로 선 종류/라벨을 고를 수 있게 한다.
          setSelection({ kind: "edge", index: r.edgeIndex });
          setTab("edit");
        }
      }
      setConnectFrom(null);
      return;
    }
    setSelection(sel);
    if (sel) setTab("edit");
  };

  // ---------- 패널 너비 ----------
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [codeWidth, setCodeWidth] = useState(DEFAULT_CODE_WIDTH);
  const maxCodeWidth = Math.max(MIN_PANEL, (workspaceRef.current?.clientWidth ?? 1200) - PALETTE_WIDTH - MIN_PANEL - 8);

  // ---------- 로그아웃 ----------
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const doLogout = async () => {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await onLogout();
    } catch (err) {
      setLogoutError(errorMessage(err));
      setLoggingOut(false);
    }
  };

  const requestLogout = () => {
    if (dirty) {
      setLogoutError("");
      setLogoutConfirm(true);
      return;
    }
    void doLogout();
  };

  // ---------- 사용자 전환 ----------
  const [switchConfirm, setSwitchConfirm] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);

  // ---------- 사용자 관리 (관리자만) ----------
  const [usersOpen, setUsersOpen] = useState(false);

  const requestSwitch = () => {
    if (dirty) {
      setSwitchConfirm(true);
      return;
    }
    setSwitchOpen(true);
  };

  // ---------- 렌더 ----------
  const Palette = saved ? PALETTES[saved.type] : null;
  // Sequence: 코드를 직접 고쳐 짝이 없는 비활성화가 생기면 Mermaid 가 그리지 못하므로 알려 주고 정리할 수 있게 한다.
  // Git Graph: Mermaid 가 그릴 수 없는 줄(없는 브랜치로 이동, 새 커밋 없는 병합 등)도 같은 방식으로 알려 준다.
  const codeIssue = useMemo(() => {
    if (saved?.type === "sequence") {
      const lines = unmatchedActivationLines(code);
      if (!lines.length) return null;
      return {
        message: `활성화되지 않은 참여자를 비활성화하는 줄이 있습니다 (${lines.map((i) => `${i + 1}번째`).join(", ")} 줄).`,
        details: [] as string[],
        fix: fixActivations,
        fixTitle: "짝이 없는 '-'와 deactivate 줄만 정리합니다",
      };
    }
    if (saved?.type === "gitgraph") {
      const issues = gitIssues(code);
      if (!issues.length) return null;
      return {
        message: "Mermaid가 그릴 수 없는 줄이 있습니다.",
        details: issues.map((i) => `${i.line.index + 1}번째 줄: ${i.message}`),
        fix: fixGitIssues,
        fixTitle: "이미 있는 branch는 checkout으로, 없는 checkout은 branch로 바꾸고, 겹치는 id는 빼고, 나머지 문제 줄은 지웁니다",
      };
    }
    return null;
  }, [saved?.type, code]);
  const fileBusy = fileNotice?.kind === "busy";

  return (
    <div className={styles.app}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h1 className={styles.appTitle}>Mermaid 편집기</h1>
          <div className={styles.viewTabs} role="tablist" aria-label="화면">
            <button
              type="button"
              role="tab"
              aria-selected={view === "diagram"}
              className={view === "diagram" ? `${styles.viewTab} ${styles.viewTabActive}` : styles.viewTab}
              onClick={() => setView("diagram")}
            >
              다이어그램
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "markdown"}
              className={view === "markdown" ? `${styles.viewTab} ${styles.viewTabActive}` : styles.viewTab}
              onClick={() => setView("markdown")}
            >
              MD 뷰어
            </button>
          </div>
          <button type="button" className="btn" onClick={openNew}>
            새 다이어그램
          </button>
          <div className={styles.inline}>
            <button type="button" className="btn" disabled={fileBusy} onClick={() => fileInputRef.current?.click()} title="JSON 파일을 새 다이어그램으로 추가합니다">
              가져오기
            </button>
            <button type="button" className="btn" disabled={fileBusy} onClick={() => void exportAll()} title="저장된 모든 다이어그램을 JSON 파일 하나로 내보냅니다">
              전체 내보내기
            </button>
            <input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={(e) => void onImportFile(e)} />
          </div>
          <NoticeText notice={fileNotice} />
        </div>
        <nav className={styles.sidebarList} aria-label="다이어그램 목록">
          <DiagramList state={list} selectedId={selectedId} onSelect={requestSelect} onRetry={loadList} />
        </nav>
        <div className={styles.sidebarFooter}>
          <span className={`${styles.userName} ellipsis`} title={user.name}>
            {user.name}
            {user.admin && <span className={styles.adminBadge}> · 관리자</span>}
          </span>
          {user.admin && (
            <button type="button" className="btn" onClick={() => setUsersOpen(true)} disabled={loggingOut}>
              사용자 관리
            </button>
          )}
          <div className={styles.userRow}>
            <button type="button" className="btn" onClick={requestSwitch} disabled={loggingOut}>
              사용자 전환
            </button>
            <button type="button" className="btn" onClick={requestLogout} disabled={loggingOut}>
              {loggingOut ? "로그아웃 중" : "로그아웃"}
            </button>
          </div>
          {logoutError && !logoutConfirm && (
            <span className={styles.errorText} role="alert">
              {logoutError}
            </span>
          )}
        </div>
      </aside>

      {/* md 뷰어는 연 파일이 유지되도록 숨기기만 한다. */}
      <main className={styles.main} hidden={view !== "markdown"}>
        <MarkdownViewer />
      </main>

      <main className={styles.main} hidden={view !== "diagram"}>
        {detail.status === "none" && (
          <div className={styles.center}>
            <p className="muted">다이어그램을 선택하거나 새로 만들어 주세요.</p>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              새 다이어그램
            </button>
          </div>
        )}

        {detail.status === "loading" && (
          <div className={styles.center}>
            <p className="muted">다이어그램을 불러오는 중입니다.</p>
          </div>
        )}

        {detail.status === "error" && (
          <div className={styles.center}>
            <p className={styles.errorText}>{detail.message}</p>
            <div className={styles.inline}>
              <button type="button" className="btn" onClick={() => setReloadKey((k) => k + 1)}>
                다시 조회
              </button>
              <button type="button" className="btn" onClick={() => setSelectedId(null)}>
                닫기
              </button>
            </div>
          </div>
        )}

        {saved && Palette && (
          <>
            <div className={styles.toolbar}>
              <div className={styles.titleField}>
                <label htmlFor="diagram-title" className={styles.srOnly}>
                  제목
                </label>
                <input
                  id="diagram-title"
                  className={styles.titleInput}
                  value={title}
                  maxLength={100}
                  required
                  aria-invalid={titleError ? true : undefined}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <span className={styles.typeLabel}>{DIAGRAM_TYPE_LABEL[saved.type]}</span>
              </div>
              <div className={styles.inline}>
                <span className={titleError || saveStatus?.kind === "error" ? styles.errorText : styles.statusText} role="status">
                  {titleError || saveStatus?.message || (dirty ? "저장되지 않은 변경사항이 있습니다." : "")}
                </span>
                <button
                  type="button"
                  className="btn"
                  title="서버에 저장된 내용을 JSON 파일로 내보냅니다"
                  onClick={() => downloadJson(saved, `${safeFileName(saved.title)}.json`)}
                >
                  JSON 내보내기
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteOpen(true);
                  }}
                >
                  삭제
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void save()}
                  disabled={saving || !dirty || !!titleError}
                  title="Ctrl+S / ⌘S"
                >
                  {saving ? "저장 중" : "저장"}
                </button>
              </div>
            </div>

            <div
              ref={workspaceRef}
              className={styles.workspace}
              style={{ "--code-width": `${Math.min(codeWidth, maxCodeWidth)}px` } as CSSProperties}
            >
              <section className={styles.panel} aria-label="요소">
                <div className={styles.tabs} role="tablist" aria-label="요소 패널">
                  <button
                    type="button"
                    role="tab"
                    id="tab-add"
                    aria-selected={tab === "add"}
                    aria-controls="tabpanel"
                    className={tab === "add" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
                    onClick={() => setTab("add")}
                  >
                    요소 추가
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-edit"
                    aria-selected={tab === "edit"}
                    aria-controls="tabpanel"
                    className={tab === "edit" ? `${styles.tab} ${styles.tabActive}` : styles.tab}
                    onClick={() => setTab("edit")}
                  >
                    요소 수정
                  </button>
                </div>
                <div id="tabpanel" role="tabpanel" aria-labelledby={tab === "add" ? "tab-add" : "tab-edit"} className={styles.panelBody}>
                  <p className={styles.hint}>
                    {tab === "add" ? "항목에 마우스를 올리면 용도가 표시됩니다." : "미리보기에서 요소를 클릭하면 여기서 수정할 수 있습니다."}
                  </p>
                  {tab === "add" && <Palette code={code} onInsert={insert} previewInsert={(snippet) => insertLines(code, snippet, cursorRef.current)} onReplaceCode={setCode} />}
                  {tab === "edit" &&
                    (selection ? (
                      <Inspector
                        type={saved.type}
                        code={code}
                        selection={selection}
                        onChange={(next, nextSelection) => {
                          setCode(next);
                          if (nextSelection) setSelection(nextSelection);
                        }}
                        onDelete={(next) => {
                          setCode(next);
                          setSelection(null);
                        }}
                        onStartConnect={() => canConnect(saved.type, selection) && setConnectFrom(selection)}
                      />
                    ) : (
                      <p className="muted">선택한 요소가 없습니다.</p>
                    ))}
                </div>
              </section>

              <section className={styles.panel} aria-labelledby="preview-heading">
                <div className={styles.panelHeader}>
                  <h2 id="preview-heading" className={styles.panelTitle}>
                    미리보기
                  </h2>
                  <div className={styles.inline}>
                    <NoticeText notice={exportNotice} />
                    <button type="button" className="btn" onClick={() => openExport("png")}>
                      PNG 내보내기
                    </button>
                    <button type="button" className="btn" onClick={() => openExport("pdf")}>
                      PDF 내보내기
                    </button>
                  </div>
                </div>
                {codeIssue && (
                  <div className={styles.fixBar} role="alert">
                    <div className={styles.fixText}>
                      <span>{codeIssue.message}</span>
                      {codeIssue.details.map((d) => (
                        <span key={d} className="muted">
                          {d}
                        </span>
                      ))}
                    </div>
                    <button type="button" className="btn" onClick={() => setCode(codeIssue.fix(code))} title={codeIssue.fixTitle}>
                      자동 정리
                    </button>
                  </div>
                )}
                <div className={styles.previewBody}>
                  <MermaidPreview code={code} type={saved.type} selection={selection} connectSource={connectFrom} onPick={onPick} />
                </div>
              </section>

              <Splitter label="미리보기와 코드 너비 조절" value={Math.min(codeWidth, maxCodeWidth)} min={MIN_PANEL} max={maxCodeWidth} onChange={setCodeWidth} />

              <section className={styles.panel} aria-labelledby="code-heading">
                <div className={styles.panelHeader}>
                  <h2 id="code-heading" className={styles.panelTitle}>
                    코드
                  </h2>
                  <span className={styles.hint}>
                    {saved.type === "gitgraph" ? "요소는 코드 맨 끝에 추가됩니다." : "요소는 커서가 있는 줄 다음에 추가됩니다."}
                  </span>
                </div>
                <textarea
                  ref={textareaRef}
                  aria-labelledby="code-heading"
                  className={styles.code}
                  value={code}
                  spellCheck={false}
                  onChange={(e) => setCode(e.target.value)}
                  aria-describedby="code-keys"
                  onSelect={(e) => {
                    cursorRef.current = e.currentTarget.selectionStart;
                  }}
                  onKeyDown={(e) => {
                    // 한글 조합 중에는 Enter·Tab 을 브라우저에 맡긴다
                    if (e.nativeEvent.isComposing) return;
                    // Esc 다음 Tab 은 들여쓰기 대신 다음 요소로 이동 (키보드로 코드 칸을 나갈 수 있게)
                    if (e.key === "Escape") {
                      codeEscRef.current = true;
                      return;
                    }
                    const released = codeEscRef.current;
                    codeEscRef.current = false;
                    if (e.key === "Tab" && released) return;
                    if (handleCodeKey(e.currentTarget, e)) e.preventDefault();
                  }}
                  onBlur={() => {
                    codeEscRef.current = false;
                  }}
                />
                <p id="code-keys" className={styles.codeKeys}>
                  Tab 들여쓰기 · Shift+Tab 내어쓰기 · Esc 다음 Tab으로 코드 칸 나가기
                </p>
              </section>
            </div>
          </>
        )}
      </main>

      <ExportDialog
        kind={saved ? exportKind : null}
        code={code}
        title={title.trim() || saved?.title || ""}
        onClose={() => setExportKind(null)}
        onDone={(message) => {
          setExportKind(null);
          setExportNotice(message ? { kind: "ok", message } : null);
        }}
      />

      <NewDiagramDialog
        open={newOpen}
        busy={creating}
        error={createError}
        onSubmit={(t, type) => void create(t, type)}
        onCancel={() => setNewOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="다이어그램 삭제"
        message={`"${saved?.title ?? ""}"을(를) 삭제합니다. 삭제한 다이어그램은 되돌릴 수 없습니다.`}
        confirmLabel={deleting ? "삭제 중" : "삭제"}
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={() => void remove()}
        onCancel={() => setDeleteOpen(false)}
      />

      <ConfirmDialog
        open={pendingSelect !== null}
        title="저장하지 않은 변경사항"
        message="저장하지 않은 변경사항이 있습니다. 변경사항을 버리고 이동할까요?"
        confirmLabel="버리고 이동"
        danger
        onConfirm={() => {
          const next = pendingSelect;
          setPendingSelect(null);
          if (!next) return;
          if (saved) {
            setTitle(saved.title);
            setCode(saved.code);
          }
          if (next.id === null) {
            setCreateError("");
            setNewOpen(true);
          } else {
            setSaveStatus(null);
            setSelectedId(next.id);
          }
        }}
        onCancel={() => setPendingSelect(null)}
      />

      <ConfirmDialog
        open={logoutConfirm}
        title="저장하지 않은 변경사항"
        message="저장하지 않은 변경사항이 있습니다. 변경사항을 버리고 로그아웃할까요?"
        confirmLabel={loggingOut ? "로그아웃 중" : "버리고 로그아웃"}
        danger
        busy={loggingOut}
        error={logoutError}
        onConfirm={() => void doLogout()}
        onCancel={() => setLogoutConfirm(false)}
      />

      <ConfirmDialog
        open={switchConfirm}
        title="저장하지 않은 변경사항"
        message="저장하지 않은 변경사항이 있습니다. 다른 사용자로 전환하면 변경사항이 사라집니다. 계속할까요?"
        confirmLabel="계속"
        danger
        onConfirm={() => {
          setSwitchConfirm(false);
          setSwitchOpen(true);
        }}
        onCancel={() => setSwitchConfirm(false)}
      />

      <SwitchUserDialog open={switchOpen} currentName={user.name} onClose={() => setSwitchOpen(false)} onSwitched={onSwitchUser} />

      {user.admin && <UserManageDialog open={usersOpen} onClose={() => setUsersOpen(false)} />}
    </div>
  );
}
