import { useCallback, useEffect, useState } from "react";
import { getMe, logout } from "./api/auth";
import type { UserInfo } from "./api/auth";
import { errorMessage, setUnauthorizedHandler } from "./api/client";
import { Dialog, dialogStyles } from "./components/Dialog";
import { LoginForm } from "./components/LoginForm";
import { EditorPage } from "./pages/EditorPage";
import { LoginPage } from "./pages/LoginPage";
import styles from "./pages/LoginPage.module.css";

type AuthState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "guest" }
  /** expired: 편집 중 세션이 끝남. 편집 내용을 잃지 않게 화면을 두고 다시 로그인 창만 띄운다. */
  | { status: "user"; user: UserInfo; expired: boolean };

export function App() {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  const check = useCallback(() => {
    setAuth({ status: "loading" });
    getMe()
      .then((user) => setAuth(user ? { status: "user", user, expired: false } : { status: "guest" }))
      .catch((err: unknown) => setAuth({ status: "error", message: errorMessage(err) }));
  }, []);

  useEffect(check, [check]);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuth((s) => (s.status === "user" ? { ...s, expired: true } : s)));
    return () => setUnauthorizedHandler(null);
  }, []);

  const onLogin = (user: UserInfo) => setAuth({ status: "user", user, expired: false });

  /** 다른 사용자로 전환: 이전 사용자의 다이어그램 주소(?id=)는 지운다. */
  const onSwitchUser = (user: UserInfo) => {
    window.history.replaceState(null, "", window.location.pathname);
    onLogin(user);
  };

  /** 실패하면 ApiError 를 던진다 (화면은 그대로). */
  const onLogout = async () => {
    await logout();
    window.history.replaceState(null, "", window.location.pathname);
    setAuth({ status: "guest" });
  };

  switch (auth.status) {
    case "loading":
      return (
        <div className={styles.center}>
          <p className="muted">불러오는 중입니다.</p>
        </div>
      );
    case "error":
      return (
        <div className={styles.center}>
          <p className={styles.error} role="alert">
            {auth.message}
          </p>
          <button type="button" className="btn" onClick={check}>
            다시 시도
          </button>
        </div>
      );
    case "guest":
      return <LoginPage onLogin={onLogin} />;
    case "user":
      return (
        <>
          {/* 사용자가 바뀌면 편집 화면 상태를 새로 만든다. */}
          <EditorPage key={auth.user.id} user={auth.user} onLogout={onLogout} onSwitchUser={onSwitchUser} />
          <Dialog open={auth.expired} title="다시 로그인" onClose={() => undefined}>
            <p className={`${dialogStyles.message} muted`}>로그인 시간이 만료되었습니다. 편집 중인 내용은 그대로 유지됩니다.</p>
            <LoginForm userId={auth.user.id} onSuccess={onLogin} />
          </Dialog>
        </>
      );
  }
}
