import type { SyncSnapshot } from "../lib/cloudSync.ts";
import { formatSavedAt, statusLabel } from "../lib/syncHelpers.ts";

export function SyncSettings({
  snapshot,
  onSignIn,
  onSignOut,
  onSyncNow,
  onRetry,
}: {
  snapshot: SyncSnapshot;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onRetry: () => void;
}) {
  return (
    <>
      <div className="section-h">
        <h2>구글 계정 동기화</h2>
        <p>로그인하면 다른 기기에서도 같은 졸업 로드맵을 이어서 볼 수 있습니다.</p>
      </div>
      <div className="card">
        {snapshot.user ? (
          <>
            <p className="sync-who">
              <b>{snapshot.user.displayName || "로그인됨"}</b>
              {snapshot.user.email ? <span>{snapshot.user.email}</span> : null}
            </p>
            <p className={snapshot.status === "error" ? "sync-line bad" : "sync-line"}>{statusLabel(snapshot.status)}</p>
            <p className="note">마지막 맞춤 {formatSavedAt(snapshot.lastSyncedAt)}</p>
            {snapshot.errorMessage ? <p className="alert bad">{snapshot.errorMessage}</p> : null}
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" type="button" onClick={onSyncNow} disabled={snapshot.status === "connecting"}>
                지금 동기화
              </button>
              {snapshot.status === "error" ? (
                <button className="btn" type="button" onClick={onRetry}>
                  다시 시도
                </button>
              ) : null}
              <button className="btn" type="button" onClick={onSignOut}>
                로그아웃
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="sync-line">{statusLabel("signed-out")}</p>
            <p className="note">로그인하지 않아도 이 기기에서 그대로 사용할 수 있습니다. 기록은 이 브라우저에 남습니다.</p>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" type="button" onClick={onSignIn}>
                로그인
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
