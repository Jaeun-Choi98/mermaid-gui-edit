import type { UserInfo } from "../api/auth";
import { Dialog, dialogStyles } from "./Dialog";
import styles from "./UserLoginPanel.module.css";
import { UserLoginPanel } from "./UserLoginPanel";

interface SwitchUserDialogProps {
  open: boolean;
  currentId: string;
  onClose: () => void;
  /** 다른 사용자로 로그인에 성공했을 때 */
  onSwitched: (user: UserInfo) => void;
}

export function SwitchUserDialog({ open, currentId, onClose, onSwitched }: SwitchUserDialogProps) {
  return (
    <Dialog open={open} title="사용자 전환" onClose={onClose}>
      {/* Dialog 는 열려 있을 때만 내용을 그리므로, 열 때마다 목록을 새로 불러오고 1단계부터 시작한다. */}
      <UserLoginPanel excludeId={currentId} emptyMessage="전환할 다른 사용자가 없습니다." onSuccess={onSwitched} />
      <p className={`${styles.current} muted`}>
        현재 사용자: <strong>{currentId}</strong>
      </p>
      <div className={dialogStyles.actions}>
        <button type="button" className="btn" onClick={onClose}>
          닫기
        </button>
      </div>
    </Dialog>
  );
}
