import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Selection } from "../../types/selection";
import styles from "../palette/Palette.module.css";

export interface InspectorProps {
  code: string;
  selection: Selection;
  /** 코드 전체를 바꾼다 */
  onChange: (code: string) => void;
  /** 이 요소에서 연결하기를 시작한다 (연결할 수 있는 요소만) */
  onStartConnect: () => void;
}

export function InspectorTitle({ kind, name }: { kind: string; name: string }) {
  return (
    <div className={styles.sectionTitle}>
      <span className="muted">{kind}</span> <span className="ellipsis" title={name}>{name}</span>
    </div>
  );
}

export function NotFound() {
  return <p className="muted">선택한 요소를 코드에서 찾을 수 없습니다. 미리보기에서 다시 선택해 주세요.</p>;
}

/** 값을 입력하고 적용(Enter) 하는 한 줄 입력칸 */
export function ApplyField({
  label,
  value,
  onApply,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onApply: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (required && !draft.trim()) return;
    if (draft !== value) onApply(draft);
  };

  return (
    <form className={styles.section} onSubmit={submit}>
      <label className={styles.field}>
        <span>
          {label}
          {required && <span className={styles.required}>*</span>}
        </span>
        <input value={draft} required={required} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} />
      </label>
      <div className={styles.actions}>
        <span />
        <button type="submit" className="btn" disabled={draft === value}>
          적용
        </button>
      </div>
    </form>
  );
}

export function ConnectButton({ onClick, children = "연결하기" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <div className={styles.actions}>
      <span className={styles.hint}>
        누른 뒤 미리보기에서 연결할 대상을 클릭합니다.
      </span>
      <button type="button" className="btn" onClick={onClick}>
        {children}
      </button>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      {label}
      {children}
    </div>
  );
}

export { styles as inspectorStyles };
