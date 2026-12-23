import type { UserInfo } from "../api/auth";
import { Dialog, dialogStyles } from "./Dialog";
import { LoginForm } from "./LoginForm";

interface SwitchUserDialogProps {
  open: boolean;
  currentName: string;
  onClose: () => void;
  /** 다른 사용자로 로그인에 성공했을 때 */
  onSwitched: (user: UserInfo) => void;
}

export function SwitchUserDialog({ open, currentName, onClose, onSwitched }: SwitchUserDialogProps) {
  return (
    <Dialog open={open} title="사용자 전환" onClose={onClose}>
      <p className={`${dialogStyles.message} muted`}>
        현재 사용자: <strong>{currentName}</strong>
      </p>
      {/* Dialog 는 열려 있을 때만 내용을 그리므로, 열 때마다 빈 폼으로 시작한다. */}
      <LoginForm onSuccess={onSwitched} onCancel={onClose} />
    </Dialog>
  );
}
