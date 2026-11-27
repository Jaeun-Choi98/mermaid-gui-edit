import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { DIAGRAM_TYPE_LABEL } from "../types/diagram";
import type { DiagramType } from "../types/diagram";
import { Dialog, dialogStyles as styles } from "./Dialog";

interface NewDiagramDialogProps {
  open: boolean;
  busy: boolean;
  error: string;
  onSubmit: (title: string, type: DiagramType) => void;
  onCancel: () => void;
}

const TYPES = Object.keys(DIAGRAM_TYPE_LABEL) as DiagramType[];

export function NewDiagramDialog({ open, busy, error, onSubmit, onCancel }: NewDiagramDialogProps) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<DiagramType>("flowchart");

  useEffect(() => {
    if (open) {
      setTitle("");
      setType("flowchart");
    }
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    onSubmit(title.trim(), type);
  };

  return (
    <Dialog open={open} title="새 다이어그램" onClose={onCancel}>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>
            제목<span className={styles.required}>*</span>
          </span>
          <input value={title} required maxLength={100} autoFocus onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>종류</span>
          <select value={type} onChange={(e) => setType(e.target.value as DiagramType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {DIAGRAM_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            취소
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>
            {busy ? "만드는 중" : "만들기"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
