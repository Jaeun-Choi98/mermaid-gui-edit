import type { UserInfo } from "../api/auth";
import { LoginForm } from "../components/LoginForm";
import styles from "./LoginPage.module.css";

export function LoginPage({ onLogin }: { onLogin: (user: UserInfo) => void }) {
  return (
    <main className={styles.page}>
      <section className={styles.box} aria-labelledby="login-title">
        <h1 id="login-title" className={styles.title}>
          Mermaid 편집기
        </h1>
        <LoginForm onSuccess={onLogin} />
      </section>
    </main>
  );
}
