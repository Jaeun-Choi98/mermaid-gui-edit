import DOMPurify from "dompurify";
import { Marked } from "marked";
import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { loadMermaid } from "../utils/mermaid";
import styles from "./MarkdownViewer.module.css";

const MAX_BYTES = 2 * 1024 * 1024;

type ViewState =
  | { status: "empty" }
  | { status: "loading"; name: string }
  | { status: "error"; message: string }
  | { status: "ok"; name: string; html: string };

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

/** 내 PC 의 .md 파일을 열어 보여 준다. ```mermaid 코드 블록은 다이어그램으로 그린다. 서버에는 저장하지 않는다. */
export function MarkdownViewer() {
  const [state, setState] = useState<ViewState>({ status: "empty" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const renderId = `md${useId().replace(/[^A-Za-z0-9]/g, "")}`;
  const seqRef = useRef(0);

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setState({ status: "error", message: "2MB보다 큰 파일은 열 수 없습니다." });
      return;
    }
    setState({ status: "loading", name: file.name });
    try {
      const text = await file.text();
      setState({ status: "ok", name: file.name, html: toHtml(text) });
    } catch {
      setState({ status: "error", message: "파일을 읽지 못했습니다." });
    }
  };

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    void openFile(e.target.files?.[0]);
    e.target.value = "";
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void openFile(e.dataTransfer.files[0]);
  };

  // 본문을 그린 뒤 mermaid 코드 블록을 다이어그램으로 바꾸고, 링크는 새 탭에서 열리게 한다.
  const html = state.status === "ok" ? state.html : null;
  useEffect(() => {
    const host = contentRef.current;
    if (!host || html === null) return;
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

  const openButton = (primary: boolean, label: string) => (
    <button type="button" className={primary ? "btn btn-primary" : "btn"} onClick={() => inputRef.current?.click()}>
      {label}
    </button>
  );

  return (
    <div
      className={dragging ? `${styles.viewer} ${styles.dragging}` : styles.viewer}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <input ref={inputRef} type="file" accept=".md,.markdown,text/markdown,text/plain" hidden onChange={onInput} />

      {state.status === "ok" && (
        <div className={styles.toolbar}>
          <span className={`${styles.fileName} ellipsis`} title={state.name}>
            {state.name}
          </span>
          {openButton(false, "다른 파일 열기")}
        </div>
      )}

      {state.status === "empty" && (
        <div className={styles.center}>
          <p className="muted">md 파일을 열거나 이 화면으로 끌어다 놓아 주세요.</p>
          <p className={styles.hint}>```mermaid 코드 블록은 다이어그램으로 보여 줍니다. 파일은 서버에 저장되지 않습니다.</p>
          {openButton(true, "파일 열기")}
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

      {state.status === "ok" && (
        <div className={styles.scroll}>
          {state.html.trim() ? (
            <article ref={contentRef} className={styles.content} dangerouslySetInnerHTML={{ __html: state.html }} />
          ) : (
            <p className={`${styles.content} muted`}>파일 내용이 없습니다.</p>
          )}
        </div>
      )}
    </div>
  );
}
