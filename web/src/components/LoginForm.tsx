import { useState } from "react";
import type { FormEvent } from "react";
import { login } from "../api/auth";
import type { UserInfo } from "../api/auth";
import { errorMessage } from "../api/client";
import { dialogStyles as styles } from "./Dialog";

interface LoginFormProps {
  onSuccess: (user: UserInfo) => void;
  /** 있으면 로그인 버튼 앞에 취소 버튼을 둔다. */
  onCancel?: () => void;
  cancelLabel?: string;
}

/** ID·비밀번호 로그인 폼. ID 목록은 서버가 주지 않으므로 직접 입력한다. */
export function LoginForm({ onSuccess, onCancel, cancelLabel = "취소" }: LoginFormProps) {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !id.trim() || !password) return;
    setBusy(true);
    setError("");
    try {
      const user = await login(id, password);
      onSuccess(user);
    } catch (err) {
      setError(errorMessage(err));
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      <label className={styles.field}>
        <span>
          ID<span className={styles.required}>*</span>
        </span>
        <input type="text" value={id} required autoComplete="username" autoFocus onChange={(e) => setId(e.target.value)} />
      </label>
      <label className={styles.field}>
        <span>
          비밀번호<span className={styles.required}>*</span>
        </span>
        <input type="password" value={password} required autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy || !id.trim() || !password}>
          {busy ? "로그인 중" : "로그인"}
        </button>
      </div>
    </form>
  );
}
