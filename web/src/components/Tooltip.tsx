import { cloneElement, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./Tooltip.module.css";

interface TooltipProps {
  content: ReactNode;
  /** aria-describedby 를 붙일 단일 요소 (버튼 등) */
  children: ReactElement<{ "aria-describedby"?: string }>;
}

const GAP = 6;
const MARGIN = 8;

/**
 * 마우스를 올리거나 키보드로 포커스하면 아래에 설명을 띄운다.
 * 스크롤 영역에 잘리지 않도록 body 에 position: fixed 로 그린다.
 */
export function Tooltip({ content, children }: TooltipProps) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !tipRef.current) return;
    const a = anchorRef.current.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    let top = a.bottom + GAP;
    if (top + t.height > window.innerHeight - MARGIN) top = a.top - GAP - t.height;
    const left = Math.min(Math.max(MARGIN, a.left), window.innerWidth - t.width - MARGIN);
    setPos({ top, left });
  }, [open]);

  const show = () => setOpen(true);
  const hide = () => {
    setOpen(false);
    setPos(null);
  };

  return (
    <span
      ref={anchorRef}
      className={styles.anchor}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          hide();
        }
      }}
    >
      {cloneElement(children, { "aria-describedby": id })}
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={id}
            role="tooltip"
            className={styles.tip}
            style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }}
          >
            {content}
          </div>,
          document.body,
        )}
    </span>
  );
}

/** 팔레트 툴팁의 공통 내용: 이름, 의미, 문법 */
export function GuideTip({ name, meaning, syntax }: { name: string; meaning: string; syntax: string }) {
  return (
    <>
      <div className={styles.name}>{name}</div>
      <div>{meaning}</div>
      <code className={styles.syntax}>{syntax}</code>
    </>
  );
}
