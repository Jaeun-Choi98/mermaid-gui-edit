import { useCallback, useEffect, useState } from "react";
import { getMe, logout } from "./api/auth";
import type { UserInfo } from "./api/auth";
import { ApiError, RESULT_INVALID_TOKEN, errorMessage, setUnauthorizedHandler } from "./api/client";
import { Dialog, dialogStyles } from "./components/Dialog";
import { LoginForm } from "./components/LoginForm";
import { EditorPage } from "./pages/EditorPage";
import { LoginPage } from "./pages/LoginPage";
import styles from "./pages/LoginPage.module.css";

type AuthState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "guest" }
  /**
   * expired: 편집 중 세션이 끝남. 편집 내용을 잃지 않게 화면을 두고 다시 로그인 창만 띄운다.
   * session: 로그인할 때마다 바뀌는 번호. 편집 화면을 새로 만들지 결정한다 (같은 사람이 다시 로그인하면 유지).
   */
  | { status: "user"; user: UserInfo; expired: boolean; session: number };

export function App() {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  const check = useCallback(() => {
    setAuth({ status: "loading" });
    getMe()
      .then((user) => setAuth({ status: "user", user, expired: false, session: 1 }))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.result === RESULT_INVALID_TOKEN) setAuth({ status: "guest" });
        else setAuth({ status: "error", message: errorMessage(err) });
      });
  }, []);

  useEffect(check, [check]);

  // 파일을 받는 곳(MD 뷰어) 밖에 파일을 떨어뜨리면 브라우저가 그 파일을 열면서 앱을 벗어난다.
  // 받는 곳은 먼저 preventDefault 하므로, 아직 처리되지 않은 파일 끌기만 막고 "놓을 수 없음" 커서를 보인다.
  useEffect(() => {
    const block = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuth((s) => (s.status === "user" ? { ...s, expired: true } : s)));
    return () => setUnauthorizedHandler(null);
  }, []);

  const onLogin = (user: UserInfo) => setAuth((s) => ({ status: "user", user, expired: false, session: (s.status === "user" ? s.session : 0) + 1 }));

  /** 다른 사용자로 전환: 이전 사용자의 다이어그램 주소(?id=)는 지운다. */
  const onSwitchUser = (user: UserInfo) => {
    window.history.replaceState(null, "", window.location.pathname);
    onLogin(user);
  };

  /** 만료 후 다시 로그인: 같은 사람이면 편집 화면을 그대로 두고, 다른 사람이면 새로 만든다. */
  const onRelogin = (user: UserInfo) => {
    setAuth((s) => {
      if (s.status === "user" && s.user.name === user.name && s.user.admin === user.admin) return { ...s, user, expired: false };
      window.history.replaceState(null, "", window.location.pathname);
      return { status: "user", user, expired: false, session: (s.status === "user" ? s.session : 0) + 1 };
    });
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
          <EditorPage key={auth.session} user={auth.user} onLogout={onLogout} onSwitchUser={onSwitchUser} />
          <Dialog open={auth.expired} title="다시 로그인" onClose={() => undefined}>
            <p className={`${dialogStyles.message} muted`}>
              로그인 시간이 만료되었습니다. {auth.user.name} 계정으로 다시 로그인하면 편집 중인 내용이 그대로 유지됩니다.
            </p>
            <LoginForm onSuccess={onRelogin} />
          </Dialog>
        </>
      );
  }
}
