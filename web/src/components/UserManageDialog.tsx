import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { errorMessage } from "../api/client";
import { addUser, deleteUser, listUsers, resetPassword } from "../api/users";
import type { UserItem } from "../api/users";
import { formatNumber } from "../utils/format";
import { Dialog, dialogStyles } from "./Dialog";
import styles from "./UserManageDialog.module.css";

type ListState = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; users: UserItem[] };

/** 목록 / 추가 / 비밀번호 재설정 / 삭제 확인 중 하나를 보여 준다. */
type View = { kind: "list" } | { kind: "add" } | { kind: "reset"; user: UserItem } | { kind: "delete"; user: UserItem };

const MIN_PASSWORD_CHARS = 8;
const MAX_PASSWORD_BYTES = 72;

/** 서버 규칙(AUTH.md)과 같은 비밀번호 검사. 문제가 없으면 빈 문자열. */
function passwordProblem(password: string, confirm: string): string {
  if ([...password].length < MIN_PASSWORD_CHARS) return `비밀번호는 ${MIN_PASSWORD_CHARS}자 이상이어야 합니다.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return `비밀번호가 너무 깁니다. ${MAX_PASSWORD_BYTES}바이트 이하로 입력해 주세요. (한글은 한 글자가 3바이트입니다.)`;
  }
  if (password !== confirm) return "비밀번호가 일치하지 않습니다.";
  return "";
}

interface UserManageDialogProps {
  open: boolean;
  onClose: () => void;
}

/** 관리자 전용: 일반 사용자 목록, 추가, 삭제, 비밀번호 재설정. 관리자 계정은 목록에 없다. */
export function UserManageDialog({ open, onClose }: UserManageDialogProps) {
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [view, setView] = useState<View>({ kind: "list" });
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    setList({ status: "loading" });
    listUsers()
      .then((users) => setList({ status: "ok", users }))
      .catch((err: unknown) => setList({ status: "error", message: errorMessage(err) }));
  }, []);

  useEffect(() => {
    if (!open) return;
    setView({ kind: "list" });
    setNotice("");
    load();
  }, [open, load]);

  const done = (message: string) => {
    setNotice(message);
    setView({ kind: "list" });
    load();
  };

  const title =
    view.kind === "add" ? "사용자 추가" : view.kind === "reset" ? "비밀번호 재설정" : view.kind === "delete" ? "사용자 삭제" : "사용자 관리";

  return (
    <Dialog open={open} title={title} onClose={view.kind === "list" ? onClose : () => setView({ kind: "list" })}>
      {view.kind === "list" && <UserList state={list} notice={notice} onRetry={load} onView={(v) => {
            setNotice("");
            setView(v);
          }} onClose={onClose} />}
      {view.kind === "add" && <AddUserForm onDone={() => done("사용자가 추가되었습니다.")} onCancel={() => setView({ kind: "list" })} />}
      {view.kind === "reset" && (
        <ResetPasswordForm user={view.user} onDone={() => done(`${view.user.name} 사용자의 비밀번호가 재설정되었습니다.`)} onCancel={() => setView({ kind: "list" })} />
      )}
      {view.kind === "delete" && (
        <DeleteUserConfirm user={view.user} onDone={() => done(`${view.user.name} 사용자가 삭제되었습니다.`)} onCancel={() => setView({ kind: "list" })} />
      )}
    </Dialog>
  );
}

function UserList({
  state,
  notice,
  onRetry,
  onView,
  onClose,
}: {
  state: ListState;
  notice: string;
  onRetry: () => void;
  onView: (v: View) => void;
  onClose: () => void;
}) {
  return (
    <>
      {notice && (
        <p className={`${dialogStyles.message} ${styles.notice}`} role="status">
          {notice}
        </p>
      )}
      {state.status === "loading" && <p className={`${dialogStyles.message} muted`}>사용자 목록을 불러오는 중입니다.</p>}
      {state.status === "error" && (
        <div className={dialogStyles.message}>
          <p className={dialogStyles.error} role="alert">
            {state.message}
          </p>
          <button type="button" className="btn" onClick={onRetry}>
            다시 조회
          </button>
        </div>
      )}
      {state.status === "ok" && state.users.length === 0 && <p className={`${dialogStyles.message} muted`}>등록된 사용자가 없습니다.</p>}
      {state.status === "ok" && state.users.length > 0 && (
        <>
          <p className={`${styles.count} muted`}>사용자 {formatNumber(state.users.length)}명 (관리자 제외)</p>
          <ul className={styles.list} aria-label="사용자 목록">
            {state.users.map((u) => (
              <li key={u.idHash} className={styles.row}>
                <span className={`${styles.name} ellipsis`} title={u.name}>
                  {u.name}
                </span>
                <button type="button" className="btn" onClick={() => onView({ kind: "reset", user: u })}>
                  비밀번호 재설정
                </button>
                <button type="button" className="btn btn-danger" onClick={() => onView({ kind: "delete", user: u })}>
                  삭제
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className={`${styles.hint} muted`}>ID와 비밀번호는 원래 값을 되살릴 수 없는 해시로만 저장하므로 목록에 보이지 않고, 기존 비밀번호도 확인할 수 없습니다.</p>
      <div className={dialogStyles.actions}>
        <button type="button" className="btn" onClick={onClose}>
          닫기
        </button>
        <button type="button" className="btn btn-primary" onClick={() => onView({ kind: "add" })}>
          사용자 추가
        </button>
      </div>
    </>
  );
}

function PasswordFields({
  password,
  confirm,
  onPassword,
  onConfirm,
  label,
}: {
  password: string;
  confirm: string;
  onPassword: (v: string) => void;
  onConfirm: (v: string) => void;
  label: string;
}) {
  return (
    <>
      <label className={dialogStyles.field}>
        <span>
          {label}
          <span className={dialogStyles.required}>*</span>
        </span>
        <input type="password" value={password} required autoComplete="new-password" onChange={(e) => onPassword(e.target.value)} />
        <span className="muted">8자 이상, 72바이트 이하</span>
      </label>
      <label className={dialogStyles.field}>
        <span>
          {label} 확인<span className={dialogStyles.required}>*</span>
        </span>
        <input type="password" value={confirm} required autoComplete="new-password" onChange={(e) => onConfirm(e.target.value)} />
      </label>
    </>
  );
}

function AddUserForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = !name.trim() ? "이름을 입력해 주세요." : !id.trim() ? "ID를 입력해 주세요." : passwordProblem(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addUser(name.trim(), id, password);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className={dialogStyles.form} onSubmit={(e) => void submit(e)}>
      <label className={dialogStyles.field}>
        <span>
          이름<span className={dialogStyles.required}>*</span>
        </span>
        <input type="text" value={name} required maxLength={50} autoFocus onChange={(e) => setName(e.target.value)} />
        <span className="muted">목록에 보이는 이름입니다. 다른 사용자와 같아도 됩니다.</span>
      </label>
      <label className={dialogStyles.field}>
        <span>
          ID<span className={dialogStyles.required}>*</span>
        </span>
        <input type="text" value={id} required maxLength={50} autoComplete="off" onChange={(e) => setId(e.target.value)} />
        <span className="muted">로그인할 때 쓰며, 대소문자를 구분하지 않습니다.</span>
      </label>
      <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} label="비밀번호" />
      {error && (
        <p className={dialogStyles.error} role="alert">
          {error}
        </p>
      )}
      <div className={dialogStyles.actions}>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          취소
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "추가 중" : "추가"}
        </button>
      </div>
    </form>
  );
}

function ResetPasswordForm({ user, onDone, onCancel }: { user: UserItem; onDone: () => void; onCancel: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = passwordProblem(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await resetPassword(user.idHash, password);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className={dialogStyles.form} onSubmit={(e) => void submit(e)}>
      <p className={styles.formMessage}>
        <strong>{user.name}</strong> 사용자의 새 비밀번호를 입력해 주세요. 저장하면 이 사용자는 바로 로그아웃됩니다.
      </p>
      <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} label="새 비밀번호" />
      {error && (
        <p className={dialogStyles.error} role="alert">
          {error}
        </p>
      )}
      <div className={dialogStyles.actions}>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          취소
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "저장 중" : "저장"}
        </button>
      </div>
    </form>
  );
}

function DeleteUserConfirm({ user, onDone, onCancel }: { user: UserItem; onDone: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await deleteUser(user.idHash);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <p className={dialogStyles.message}>
        <strong>{user.name}</strong> 사용자를 삭제할까요? 이 사용자는 바로 로그아웃되며, 삭제는 되돌릴 수 없습니다.
      </p>
      {error && (
        <p className={dialogStyles.error} role="alert">
          {error}
        </p>
      )}
      <div className={dialogStyles.actions}>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          취소
        </button>
        <button type="button" className="btn btn-danger" onClick={() => void confirm()} disabled={busy} autoFocus>
          {busy ? "삭제 중" : "삭제"}
        </button>
      </div>
    </>
  );
}
