import type { UserInfo } from "../api/auth";
import { UserLoginPanel } from "../components/UserLoginPanel";
import styles from "./LoginPage.module.css";

export function LoginPage({ onLogin }: { onLogin: (user: UserInfo) => void }) {
  return (
    <main className={styles.page}>
      <section className={styles.box} aria-labelledby="login-title">
        <h1 id="login-title" className={styles.title}>
          Mermaid 편집기
        </h1>
        <UserLoginPanel emptyMessage="등록된 사용자가 없습니다." onSuccess={onLogin} />
      </section>
    </main>
  );
}
