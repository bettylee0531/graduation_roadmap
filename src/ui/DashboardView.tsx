import type { Bucket, Metric, Report } from "../lib/engine.ts";
import { filled } from "../lib/engine.ts";
import { fmt } from "./parts.tsx";

const planIds = [
  "total",
  "edutech",
  "edutech-required",
  "english",
  "basic-edu",
  "basic-eng",
  "subject-edutech",
  "subject-english",
  "theory",
  "disposition",
  "practice",
  "teaching-total",
  "native-english",
  "native-edutech",
];

function statusOf(item: Metric, report: Report) {
  if (item.id === "native-edutech") return "면제";
  if (item.id === "native-english" && report.nativeEnglishState === "in_progress") return "통과 시 충족";
  return item.met ? "충족" : "부족";
}

function Bar({ bucket, target }: { bucket: Bucket; target: number }) {
  const scale = Math.max(target, filled(bucket), 1);
  const width = (part: number) => `${(part / scale) * 100}%`;
  return (
    <div className="dash-bar" aria-hidden="true">
      <span className="dash-done" style={{ width: width(bucket.completed) }} />
      <span className="dash-now" style={{ width: width(bucket.inProgress) }} />
      <span className="dash-plan" style={{ width: width(bucket.planned) }} />
    </div>
  );
}

export function DashboardView({ report }: { report: Report }) {
  const academic = planIds.map((id) => report.metrics.find((item) => item.id === id)).filter((item): item is Metric => Boolean(item));
  const life = report.metrics.filter((item) => !planIds.includes(item.id));
  const nativeNote =
    report.nativeEnglishState === "done"
      ? "영어 원어강의는 영어작문 이수로 끝나 있다."
      : "영어 원어강의는 26-2 영어작문을 통과하면 끝난다. 지금은 수강 중이다.";
  const gap =
    report.unmetPlan.length === 0
      ? "계획에 넣은 수업만 보면 학점 요건은 채워진다."
      : `아직 비는 요건: ${report.unmetPlan.join(", ")}.`;

  return (
    <Portal report={report} academic={academic} life={life} gap={gap} nativeNote={nativeNote} />
  );
}

function Portal({
  report,
  academic,
  life,
  gap,
  nativeNote,
}: {
  report: Report;
  academic: Metric[];
  life: Metric[];
  gap: string;
  nativeNote: string;
}) {
  return (
    <>
      <p className="portal-kicker">졸업요건 조회</p>
      <p className="portal-sum">
        26-2까지 <strong>{fmt(report.totalThrough262)}</strong>학점
        <span>28-2 계획 {fmt(report.totalPlanned)}</span>
        <span>기준 140</span>
      </p>
      <p className="portal-copy">{gap} {nativeNote}</p>
      <PortalTable title="이수 현황" rows={[...academic, ...life]} report={report} />
    </>
  );
}

function cells(item: Metric) {
  const credit = item.credits?.bucket;
  const count = item.count?.bucket;
  const bucket = credit ?? count;
  const target = item.credits?.target ?? item.count?.target ?? 0;
  if (!bucket || item.id === "native-edutech") {
    return { done: "—", now: "—", plan: "—", target: "면제", bucket: null, targetN: 0 };
  }
  return {
    done: fmt(bucket.completed),
    now: fmt(bucket.inProgress),
    plan: fmt(bucket.planned),
    target: fmt(target),
    bucket,
    targetN: target,
  };
}

function PortalTable({ title, rows, report }: { title: string; rows: Metric[]; report: Report }) {
  return (
    <table className="portal-table">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th>항목</th>
          <th>이수</th>
          <th>수강</th>
          <th>계획</th>
          <th>기준</th>
          <th>막대</th>
          <th>판정</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => {
          const cell = cells(item);
          const state = statusOf(item, report);
          return (
            <tr key={item.id}>
              <th>
                {item.label}
                {item.credits && item.count ? <small> {fmt(filled(item.count.bucket))}/{fmt(item.count.target)} {item.count.unit}</small> : null}
              </th>
              <td>{cell.done}</td>
              <td>{cell.now}</td>
              <td>{cell.plan}</td>
              <td>{cell.target}</td>
              <td>{cell.bucket ? <Bar bucket={cell.bucket} target={cell.targetN} /> : "면제"}</td>
              <td className={state === "부족" ? "is-short" : "is-ok"}>{state}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

