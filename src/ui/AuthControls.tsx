import type { SyncSnapshot } from "../lib/cloudSync.ts";
import { statusLabel } from "../lib/syncHelpers.ts";

function initialOf(snapshot: SyncSnapshot) {
  const name = snapshot.user?.displayName || snapshot.user?.email || "계";
  return name.trim().charAt(0) || "계";
}

export function AuthControls({
  snapshot,
  onSignIn,
  onSignOut,
  onRetry,
}: {
  snapshot: SyncSnapshot;
  onSignIn: () => void;
  onSignOut: () => void;
  onRetry: () => void;
}) {
  if (!snapshot.user) {
    return (
      <div className="auth-slot no-print">
        <button className="btn small" type="button" onClick={onSignIn}>
          구글 로그인
        </button>
      </div>
    );
  }

  const name = snapshot.user.displayName || snapshot.user.email || "로그인됨";
  return (
    <div className="auth-slot no-print">
      <div className="auth-chip">
        {snapshot.user.photoURL ? (
          <img className="auth-avatar" src={snapshot.user.photoURL} alt="" />
        ) : (
          <span className="auth-avatar fallback" aria-hidden="true">
            {initialOf(snapshot)}
          </span>
        )}
        <div className="auth-meta">
          <b>{name}</b>
          <span className={snapshot.status === "error" ? "sync-status bad" : "sync-status"}>
            {statusLabel(snapshot.status)}
          </span>
        </div>
        {snapshot.status === "error" ? (
          <button className="btn small" type="button" onClick={onRetry}>
            다시 시도
          </button>
        ) : null}
        <button className="btn small ghost" type="button" onClick={onSignOut}>
          로그아웃
        </button>
      </div>
    </div>
  );
}
