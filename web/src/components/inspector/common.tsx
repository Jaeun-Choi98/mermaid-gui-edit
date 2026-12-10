import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Selection } from "../../types/selection";
import { ConfirmDialog } from "../Dialog";
import styles from "../palette/Palette.module.css";

export interface InspectorProps {
  code: string;
  selection: Selection;
  /** 코드 전체를 바꾼다. 이름 변경처럼 선택한 요소의 id 가 바뀌면 새 선택도 넘긴다. */
  onChange: (code: string, nextSelection?: Selection) => void;
  /** 이 요소에서 연결하기를 시작한다 (연결할 수 있는 요소만) */
  onStartConnect: () => void;
  /** 요소를 지운 코드로 바꾸고 선택을 해제한다 */
  onDelete: (code: string) => void;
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
  validate,
}: {
  label: string;
  value: string;
  onApply: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  /** 잘못된 값이면 오류 문구를 돌려준다 */
  validate?: (value: string) => string;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft(value);
    setError("");
  }, [value]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (required && !draft.trim()) return;
    const err = validate?.(draft) ?? "";
    setError(err);
    if (!err && draft !== value) onApply(draft);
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
      {error && <div className={styles.error}>{error}</div>}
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

/**
 * 요소 삭제 버튼. next 는 지운 뒤의 코드이고, 이 화면에서 지울 수 없는 요소면 null.
 * 저장 전까지 서버에는 반영되지 않지만, 다른 수정과 섞이면 되돌리기 어려우므로 확인을 거친다.
 */
export function DeleteSection({
  message,
  next,
  unsupported = "이 요소는 코드에서 직접 삭제해 주세요.",
  onDelete,
}: {
  message: string;
  next: string | null;
  unsupported?: string;
  onDelete: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={styles.actions}>
        <span className={styles.hint}>{next === null ? unsupported : ""}</span>
        <button type="button" className="btn btn-danger" disabled={next === null} onClick={() => setOpen(true)}>
          삭제
        </button>
      </div>
      <ConfirmDialog
        open={open}
        title="요소 삭제"
        message={message}
        confirmLabel="삭제"
        danger
        onConfirm={() => {
          setOpen(false);
          if (next !== null) onDelete(next);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

export { styles as inspectorStyles };
