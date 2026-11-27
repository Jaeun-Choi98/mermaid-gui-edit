import { useEffect, useState } from "react";
import { listUsers } from "../api/auth";
import type { UserInfo } from "../api/auth";
import { errorMessage } from "../api/client";
import { dialogStyles } from "./Dialog";
import { LoginForm } from "./LoginForm";
import styles from "./UserLoginPanel.module.css";

type UsersState = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; users: UserInfo[] };

interface UserLoginPanelProps {
  /** 목록에서 뺄 사용자 (사용자 전환 시 현재 사용자) */
  excludeId?: string;
  emptyMessage: string;
  onSuccess: (user: UserInfo) => void;
}

/** 1단계: 사용자 목록에서 선택 → 2단계: 그 사용자의 비밀번호 입력 */
export function UserLoginPanel({ excludeId, emptyMessage, onSuccess }: UserLoginPanelProps) {
  const [state, setState] = useState<UsersState>({ status: "loading" });
  const [target, setTarget] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setState({ status: "loading" });
    let alive = true;
    listUsers()
      .then((users) => alive && setState({ status: "ok", users }))
      .catch((err: unknown) => alive && setState({ status: "error", message: errorMessage(err) }));
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  if (target) {
    return <LoginForm key={target} userId={target} onSuccess={onSuccess} onCancel={() => setTarget(null)} cancelLabel="뒤로" />;
  }

  if (state.status === "loading") {
    return <p className={`${dialogStyles.message} muted`}>사용자 목록을 불러오는 중입니다.</p>;
  }

  if (state.status === "error") {
    return (
      <div className={dialogStyles.message}>
        <p className={dialogStyles.error} role="alert">
          {state.message}
        </p>
        <button type="button" className="btn" onClick={() => setReloadKey((k) => k + 1)}>
          다시 조회
        </button>
      </div>
    );
  }

  const users = state.users.filter((u) => u.id !== excludeId);
  if (users.length === 0) {
    return <p className={`${dialogStyles.message} muted`}>{emptyMessage}</p>;
  }

  return (
    <ul className={styles.list} aria-label="사용자 목록">
      {users.map((u) => (
        <li key={u.id}>
          <button type="button" className={styles.item} onClick={() => setTarget(u.id)}>
            <span className="ellipsis" title={u.id}>
              {u.id}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
