import DOMPurify from "dompurify";
import { Marked } from "marked";
import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, KeyboardEvent } from "react";
import { loadMermaid } from "../utils/mermaid";
import { ConfirmDialog } from "./Dialog";
import styles from "./MarkdownViewer.module.css";

const MAX_BYTES = 2 * 1024 * 1024;

type ViewState =
  | { status: "empty" }
  | { status: "loading"; name: string }
  | { status: "error"; message: string }
  /**
   * handle: 덮어쓸 수 있는 원래 파일 (Chrome·Edge 에서 파일 열기나 끌어다 놓기로 연 경우). 없으면 저장할 때 내려받는다.
   * notice: 마지막 저장 결과 안내
   * isNew: 새로 작성해서 아직 한 번도 저장하지 않은 문서
   */
  | { status: "ok"; name: string; source: string; html: string; handle: FileSystemFileHandle | null; notice: string; isNew: boolean };

const NEW_NAME = "새 문서.md";
const NEW_PLACEHOLDER = "# 제목\n\n본문을 적어 주세요.\n\n```mermaid\nflowchart LR\n  A --> B\n```";

// ---------- 원래 파일에 덮어쓰기 (File System Access API, Chrome·Edge) ----------
// 표준 DOM 타입에 아직 없는 부분만 적는다.
type ReadWrite = { mode: "readwrite" };
interface PermissionHandle {
  queryPermission?: (o: ReadWrite) => Promise<PermissionState>;
  requestPermission?: (o: ReadWrite) => Promise<PermissionState>;
}
type OpenFilePicker = (o: { types: { description: string; accept: Record<string, string[]> }[]; multiple?: boolean }) => Promise<FileSystemFileHandle[]>;
interface HandleItem {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
}

type SaveFilePicker = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;

function saveFilePicker(): SaveFilePicker | undefined {
  return (window as Window & { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker?.bind(window);
}

function openFilePicker(): OpenFilePicker | undefined {
  return (window as Window & { showOpenFilePicker?: OpenFilePicker }).showOpenFilePicker?.bind(window);
}

async function canWrite(handle: FileSystemFileHandle): Promise<boolean> {
  const h = handle as FileSystemFileHandle & PermissionHandle;
  const mode: ReadWrite = { mode: "readwrite" };
  if ((await h.queryPermission?.(mode)) === "granted") return true;
  return (await h.requestPermission?.(mode)) === "granted";
}

async function writeFile(handle: FileSystemFileHandle, text: string): Promise<void> {
  const w = await handle.createWritable();
  await w.write(text);
  await w.close();
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const MD_TYPES = [{ description: "Markdown", accept: { "text/markdown": [".md", ".markdown"], "text/plain": [".md", ".markdown", ".txt"] } }];

/** 편집 중 미리보기를 다시 그리기까지 기다리는 시간 (ms) */
const PREVIEW_DELAY = 300;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * mermaid 도 같은 marked 를 쓰므로 전역 설정을 건드리지 않게 따로 인스턴스를 만든다.
 * 폐쇄망이라 외부 이미지는 불러오지 않고 대체 텍스트만 보여 준다.
 */
const md = new Marked({
  gfm: true,
  async: false,
  renderer: {
    image({ text }) {
      return `<em>[이미지${text ? `: ${escapeHtml(text)}` : ""}]</em>`;
    },
  },
});

function toHtml(source: string): string {
  const raw = md.parse(source, { async: false });
  return DOMPurify.sanitize(raw, {
    // 외부 리소스를 불러오는 태그/속성은 막는다.
    FORBID_TAGS: ["img", "picture", "source", "video", "audio", "iframe", "object", "embed", "image", "style", "link", "form"],
    FORBID_ATTR: ["style", "srcset"],
  });
}

/** 변환한 HTML 을 보여 주고, 그린 뒤 mermaid 코드 블록을 다이어그램으로 바꾼다. */
function MarkdownContent({ html }: { html: string }) {
  const contentRef = useRef<HTMLElement>(null);
  const renderId = `md${useId().replace(/[^A-Za-z0-9]/g, "")}`;
  const seqRef = useRef(0);

  // 본문을 그린 뒤 mermaid 코드 블록을 다이어그램으로 바꾸고, 링크는 새 탭에서 열리게 한다.
  useEffect(() => {
    const host = contentRef.current;
    if (!host) return;
    const seq = ++seqRef.current;
    let alive = true;

    for (const a of host.querySelectorAll("a[href]")) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    }

    const blocks = [...host.querySelectorAll("pre > code.language-mermaid")].map((code) => {
      const box = document.createElement("div");
      box.className = styles.diagram;
      const status = document.createElement("p");
      status.className = styles.diagramStatus;
      status.textContent = "다이어그램을 그리는 중입니다.";
      box.append(status);
      const source = code.textContent ?? "";
      code.parentElement!.replaceWith(box);
      return { box, source };
    });
    if (blocks.length === 0) return;

    const fail = (box: HTMLElement, source: string, message: string) => {
      const err = document.createElement("p");
      err.className = styles.diagramError;
      err.textContent = `다이어그램을 그리지 못했습니다: ${message}`;
      const pre = document.createElement("pre");
      pre.textContent = source;
      box.replaceChildren(err, pre);
    };

    void (async () => {
      let mermaid;
      try {
        mermaid = await loadMermaid();
      } catch {
        blocks.forEach((b) => alive && fail(b.box, b.source, "mermaid를 불러오지 못했습니다."));
        return;
      }
      for (const [i, b] of blocks.entries()) {
        if (!alive) return;
        if (!b.source.trim()) {
          fail(b.box, b.source, "코드가 비어 있습니다.");
          continue;
        }
        try {
          const { svg } = await mermaid.render(`${renderId}-${seq}-${i}`, b.source);
          if (alive) b.box.innerHTML = svg;
        } catch (err) {
          if (alive) fail(b.box, b.source, err instanceof Error ? err.message : String(err));
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [html, renderId]);

  if (!html.trim()) return <p className={`${styles.content} muted`}>내용이 없습니다.</p>;
  return <article ref={contentRef} className={styles.content} dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * 내 PC 의 .md 파일을 열어 보여 준다. ```mermaid 코드 블록은 다이어그램으로 그린다.
 * 편집해서 저장하면 원래 파일에 덮어쓴다 (덮어쓸 수 없는 브라우저에서는 내려받는다). 서버에는 저장하지 않는다.
 */
export function MarkdownViewer() {
  const [state, setState] = useState<ViewState>({ status: "empty" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // 편집 중인 원문. null 이면 보기 모드
  const [draft, setDraft] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const editing = draft !== null && state.status === "ok";
  const dirty = editing && draft !== state.source;

  const openFile = async (file: File | undefined, handle: FileSystemFileHandle | null = null) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setState({ status: "error", message: "2MB보다 큰 파일은 열 수 없습니다." });
      return;
    }
    setState({ status: "loading", name: file.name });
    try {
      const text = await file.text();
      setState({ status: "ok", name: file.name, source: text, html: toHtml(text), handle, notice: "", isNew: false });
    } catch {
      setState({ status: "error", message: "파일을 읽지 못했습니다." });
    }
  };

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    void openFile(e.target.files?.[0]);
    e.target.value = "";
  };

  // Chrome·Edge 는 브라우저 파일 열기 창으로 열어야 나중에 덮어쓸 수 있다. 없으면 일반 파일 선택으로 연다.
  const pickFile = async () => {
    const picker = openFilePicker();
    if (!picker) {
      inputRef.current?.click();
      return;
    }
    try {
      const [handle] = await picker({ types: MD_TYPES, multiple: false });
      await openFile(await handle.getFile(), handle);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // 창을 닫음
      setState({ status: "error", message: "파일을 열지 못했습니다." });
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    // 편집 중에는 다른 파일로 바뀌지 않게 무시한다.
    if (editing) return;
    const file = e.dataTransfer.files[0];
    // 덮어쓰기용 핸들은 drop 이벤트 안에서 바로 요청해야 받을 수 있다.
    const item = e.dataTransfer.items[0] as (DataTransferItem & HandleItem) | undefined;
    const pending = item?.getAsFileSystemHandle?.().catch(() => null) ?? Promise.resolve(null);
    void pending.then((h) => openFile(file, h?.kind === "file" ? (h as FileSystemFileHandle) : null));
  };

  // 편집 중에는 잠시 멈춘 뒤 미리보기를 다시 그린다.
  useEffect(() => {
    if (draft === null) return;
    const t = window.setTimeout(() => setPreviewHtml(toHtml(draft)), PREVIEW_DELAY);
    return () => window.clearTimeout(t);
  }, [draft]);

  // 빈 문서로 바로 편집을 시작한다. 처음 저장할 때 저장할 위치를 고른다.
  const startNew = () => {
    setState({ status: "ok", name: NEW_NAME, source: "", html: "", handle: null, notice: "", isNew: true });
    setPreviewHtml("");
    setSaveError("");
    setDraft("");
  };

  const startEdit = () => {
    if (state.status !== "ok") return;
    setPreviewHtml(state.html);
    setSaveError("");
    setDraft(state.source);
  };

  const saveEdit = async () => {
    if (state.status !== "ok" || draft === null || saving) return;
    if (draft === state.source && !state.isNew) {
      setDraft(null);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      let notice: string;
      let handle = state.handle;
      const picker = saveFilePicker();
      // 새 문서는 처음 저장할 때 저장할 위치와 이름을 고른다. 그다음부터는 그 파일에 덮어쓴다.
      if (!handle && state.isNew && picker) {
        try {
          handle = await picker({ suggestedName: state.name, types: MD_TYPES });
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return; // 창을 닫음: 계속 편집
          throw err;
        }
      }
      if (handle) {
        if (!(await canWrite(handle))) {
          setSaveError("파일에 쓸 권한이 없어 저장하지 못했습니다. 브라우저의 권한 요청을 허용해 주세요.");
          return;
        }
        await writeFile(handle, draft);
        notice = "파일에 저장되었습니다.";
      } else {
        download(state.name, draft);
        notice = state.isNew
          ? "이 브라우저에서는 저장할 위치를 고를 수 없어 파일로 내려받았습니다."
          : "이 브라우저에서는 원래 파일에 덮어쓸 수 없어 같은 이름의 파일로 내려받았습니다.";
      }
      setState({ ...state, name: handle?.name ?? state.name, handle, source: draft, html: toHtml(draft), notice, isNew: false });
      setDraft(null);
    } catch (err) {
      setSaveError(`파일에 저장하지 못했습니다: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  // 한 번도 저장하지 않은 새 문서를 그만두면 처음 화면으로 돌아간다.
  const leaveEdit = () => {
    setDraft(null);
    if (state.status === "ok" && state.isNew) setState({ status: "empty" });
  };

  const discardEdit = () => {
    setConfirmDiscard(false);
    leaveEdit();
  };

  const requestCancel = () => {
    if (dirty) setConfirmDiscard(true);
    else leaveEdit();
  };

  const onEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void saveEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      requestCancel();
    }
  };

  const openButton = (primary: boolean, label: string) => (
    <button type="button" className={primary ? "btn btn-primary" : "btn"} onClick={() => void pickFile()}>
      {label}
    </button>
  );

  return (
    <div
      className={dragging ? `${styles.viewer} ${styles.dragging}` : styles.viewer}
      onDragEnter={(e) => {
        e.preventDefault();
        if (!editing) setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!editing) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <input ref={inputRef} type="file" accept=".md,.markdown,text/markdown,text/plain" hidden onChange={onInput} />

      {state.status === "ok" && (
        <div className={styles.toolbar}>
          <div className={styles.titleGroup}>
            <span className={`${styles.fileName} ellipsis`} title={state.name}>
              {state.name}
            </span>
            {editing ? (
              saveError ? (
                <span className={`${styles.error} ellipsis`} role="alert" title={saveError}>
                  {saveError}
                </span>
              ) : (
                <span className={`${styles.hint} ellipsis`}>{state.isNew ? "새 문서 · 아직 파일로 저장하지 않았습니다." : dirty ? "편집 중 · 저장하지 않은 변경사항이 있습니다." : "편집 중"}</span>
              )
            ) : (
              state.notice && (
                <span className={`${styles.hint} ellipsis`} title={state.notice}>
                  {state.notice}
                </span>
              )
            )}
          </div>
          <div className={styles.actions}>
            {editing ? (
              <>
                <button type="button" className="btn" onClick={requestCancel} disabled={saving}>
                  취소
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void saveEdit()}
                  disabled={saving}
                  title={
                    state.handle
                      ? "원래 파일에 덮어씁니다 (Ctrl/⌘+S)"
                      : state.isNew && saveFilePicker()
                        ? "저장할 위치를 고릅니다 (Ctrl/⌘+S)"
                        : "같은 이름의 파일로 내려받습니다 (Ctrl/⌘+S)"
                  }
                >
                  {saving ? "저장 중" : "저장"}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn" onClick={startEdit}>
                  편집
                </button>
                <button type="button" className="btn" onClick={startNew}>
                  새로 작성
                </button>
                {openButton(false, "다른 파일 열기")}
              </>
            )}
          </div>
        </div>
      )}

      {state.status === "empty" && (
        <div className={styles.center}>
          <p className="muted">md 파일을 열거나 이 화면으로 끌어다 놓거나, 새로 작성해 주세요.</p>
          <p className={styles.hint}>```mermaid 코드 블록은 다이어그램으로 보여 줍니다. 편집 후 저장하면 원래 파일에 덮어쓰며(Chrome·Edge), 서버에는 저장되지 않습니다.</p>
          <div className={styles.actions}>
            {openButton(true, "파일 열기")}
            <button type="button" className="btn" onClick={startNew}>
              새로 작성
            </button>
          </div>
        </div>
      )}

      {state.status === "loading" && (
        <div className={styles.center}>
          <p className="muted">{state.name} 파일을 읽는 중입니다.</p>
        </div>
      )}

      {state.status === "error" && (
        <div className={styles.center}>
          <p className={styles.error} role="alert">
            {state.message}
          </p>
          {openButton(false, "다시 열기")}
        </div>
      )}

      {state.status === "ok" && !editing && (
        <div className={styles.scroll}>
          <MarkdownContent html={state.html} />
        </div>
      )}

      {editing && (
        <div className={styles.editor}>
          <textarea
            className={styles.source}
            aria-label="마크다운 원문"
            value={draft}
            placeholder={state.isNew ? NEW_PLACEHOLDER : undefined}
            spellCheck={false}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onEditorKey}
          />
          <div className={styles.scroll} aria-label="편집 미리보기">
            <MarkdownContent html={previewHtml} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDiscard}
        title="편집 취소"
        message="저장하지 않은 편집 내용을 버립니다. 되돌릴 수 없습니다."
        confirmLabel="버리기"
        danger
        onConfirm={discardEdit}
        onCancel={() => setConfirmDiscard(false)}
      />
    </div>
  );
}
