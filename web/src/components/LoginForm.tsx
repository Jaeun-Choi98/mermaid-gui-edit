import { useState } from "react";
import type { FormEvent } from "react";
import { login } from "../api/auth";
import type { UserInfo } from "../api/auth";
import { errorMessage } from "../api/client";
import { dialogStyles as styles } from "./Dialog";

interface LoginFormProps {
  /** 사용자 목록에서 고른(또는 다시 로그인할) 아이디 */
  userId: string;
  onSuccess: (user: UserInfo) => void;
  /** 있으면 로그인 버튼 앞에 취소 버튼을 둔다. */
  onCancel?: () => void;
  cancelLabel?: string;
}

export function LoginForm({ userId, onSuccess, onCancel, cancelLabel = "취소" }: LoginFormProps) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError("");
    try {
      const user = await login(userId, password);
      onSuccess(user);
    } catch (err) {
      setError(errorMessage(err));
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      {/* 아이디는 바꿀 수 없으므로 글자로만 보여 주고, 첫 포커스가 비밀번호로 가게 한다. */}
      <div className={styles.field}>
        <span>아이디</span>
        <strong className="ellipsis" title={userId}>
          {userId}
        </strong>
        <input type="hidden" name="username" autoComplete="username" value={userId} />
      </div>
      <label className={styles.field}>
        <span>
          비밀번호<span className={styles.required}>*</span>
        </span>
        <input
          type="password"
          value={password}
          required
          autoComplete="current-password"
          autoFocus
          onChange={(e) => setPassword(e.target.value)}
        />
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
        <button type="submit" className="btn btn-primary" disabled={busy || !password}>
          {busy ? "로그인 중" : "로그인"}
        </button>
      </div>
    </form>
  );
}
