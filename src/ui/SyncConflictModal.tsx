import type { ConflictPrompt } from "../lib/cloudSync.ts";
import { formatSavedAt } from "../lib/syncHelpers.ts";

function Summary({ title, summary }: { title: string; summary: ConflictPrompt["local"] }) {
  return (
    <div className="conflict-card">
      <b>{title}</b>
      <p>수강 계획 안 {summary.planCount}개</p>
      <p>지금 보는 안 과목 {summary.placedCount}개</p>
      <p>성적 입력 {summary.gradeCount}개</p>
      <p>마지막 저장 {formatSavedAt(summary.savedAt)}</p>
    </div>
  );
}

export function SyncConflictModal({
  conflict,
  onChoose,
}: {
  conflict: ConflictPrompt;
  onChoose: (choice: "cloud" | "local") => void;
}) {
  return (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="conflict-title">
      <div className="modal-card">
        <h2 id="conflict-title">기록이 서로 달라요</h2>
        <p>
          이 기기와 구글 계정에 저장된 졸업 로드맵이 다릅니다. 어느 쪽을 쓸지 골라 주세요. 고르기 전 이 기기 기록은 따로
          남겨 둡니다.
        </p>
        <div className="conflict-grid">
          <Summary title="이 기기 기록" summary={conflict.local} />
          <Summary title="계정 기록" summary={conflict.cloud} />
        </div>
        <div className="row">
          <button className="btn primary" type="button" onClick={() => onChoose("cloud")}>
            계정 기록 불러오기
          </button>
          <button className="btn" type="button" onClick={() => onChoose("local")}>
            이 기기 기록 올리기
          </button>
        </div>
      </div>
    </div>
  );
}
