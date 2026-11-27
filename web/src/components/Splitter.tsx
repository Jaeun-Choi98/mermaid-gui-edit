import { useRef } from "react";
import styles from "./Splitter.module.css";

interface SplitterProps {
  /** 오른쪽 패널의 현재 너비(px) */
  value: number;
  min: number;
  max: number;
  onChange: (width: number) => void;
  label: string;
}

const KEY_STEP = 16;

/** 세로 구분선을 끌어서 오른쪽 패널 너비를 바꾼다. 키보드 ←/→ 로도 조절한다. */
export function Splitter({ value, min, max, onChange, label }: SplitterProps) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)));

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      className={styles.splitter}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, width: value };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        // 구분선을 왼쪽으로 끌면 오른쪽 패널이 넓어진다.
        onChange(clamp(drag.current.width - (e.clientX - drag.current.x)));
      }}
      onPointerUp={(e) => {
        drag.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onChange(clamp(value + KEY_STEP));
        else if (e.key === "ArrowRight") onChange(clamp(value - KEY_STEP));
        else return;
        e.preventDefault();
      }}
    />
  );
}
