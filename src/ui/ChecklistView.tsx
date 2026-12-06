import { CATALOG } from "../data/catalog.ts";
import type { AppState } from "../data/types.ts";
import type { Report } from "../lib/engine.ts";
import { Field } from "./parts.tsx";

const groups = [
  { tag: "theory", title: "교직이론", skip: new Set(["BHAA09606"]) },
  { tag: "disposition", title: "교직소양", skip: new Set<string>() },
  { tag: "practice", title: "교육실습 영역", skip: new Set(["BHAA39611"]) },
];

export function ChecklistView({
  state,
  setState,
  report,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  report: Report;
}) {
  const placed = new Map(state.placements.map((item) => [item.courseId, item]));
  const setNon = (patch: Partial<AppState["nonCredit"]>) =>
    setState((prev) => ({ ...prev, nonCredit: { ...prev.nonCredit, ...patch } }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.tag}>
            <h2 className="text-lg font-semibold">{group.title}</h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {CATALOG.filter((course) => course.tags.includes(group.tag) && !group.skip.has(course.id)).map((course) => {
                const item = placed.get(course.id);
                const label = !item ? "없음" : item.status === "completed" ? "이수" : item.status === "in_progress" ? "수강 중" : "계획";
                return (
                  <li key={course.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-medium">
                        {course.name}
                        <span className="ml-2 text-sm font-normal text-stone-500">{course.credits}학점</span>
                      </p>
                      {course.satisfiesEdutech ? (
                        <p className="mt-1 text-sm text-leaf">교직 학점이며 교육방법 및 교육공학 영역도 충족</p>
                      ) : null}
                      {course.note && !course.satisfiesEdutech ? <p className="mt-1 text-sm text-stone-500">{course.note}</p> : null}
                    </div>
                    <span className={item ? "text-sm text-pine" : "text-sm text-stone-400"}>{label}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <section className="rounded-2xl border border-line bg-sand p-4 text-sm leading-6">
          <p>창의성과교육은 듣지 않는다. 확인할 항목이 아니다.</p>
          <p className="mt-1">교육봉사2는 교육실습 4학점 구성에 넣지 않았다. 카탈로그에는 남아 있다.</p>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-semibold">비교과</h2>
          <div className="mt-3 space-y-3">
            <Field label={`적·인성검사 / ${state.targets.personality}회`} value={state.nonCredit.personality} onChange={(personality) => setNon({ personality })} />
            <Field label={`응급처치·심폐소생술 / ${state.targets.firstAid}회`} value={state.nonCredit.firstAid} onChange={(firstAid) => setNon({ firstAid })} />
            <Field label={`성인지교육 / ${state.targets.gender}회`} value={state.nonCredit.gender} onChange={(gender) => setNon({ gender })} />
            <Field label={`교육봉사 / ${state.targets.serviceHours}시간`} value={state.nonCredit.serviceHours} onChange={(serviceHours) => setNon({ serviceHours })} />
          </div>
          <p className="mt-3 text-sm leading-6 text-stone-500">성인지 1회는 시트의 26-1 수료 메모다. 횟수가 다르면 여기서 고친다.</p>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-semibold">교육공학 졸업작품·실기</h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">수업 학점이 아니다. 나중에 구글 드라이브로 따로 제출한다.</p>
          <button
            className="mt-3 rounded-full bg-pine px-4 py-2 text-sm text-white"
            type="button"
            onClick={() => setNon({ capstone: state.nonCredit.capstone === "done" ? "pending" : "done" })}
          >
            {state.nonCredit.capstone === "done" ? "제출 완료 · 미제출로 되돌리기" : "미제출 · 제출 완료로 표시"}
          </button>
        </section>
        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-semibold">교직다전공 신청</h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">2027년 4월에 신청한다.</p>
          <button
            className="mt-3 rounded-full bg-pine px-4 py-2 text-sm text-white"
            type="button"
            onClick={() => setNon({ doubleMajor: state.nonCredit.doubleMajor === "done" ? "pending" : "done" })}
          >
            {state.nonCredit.doubleMajor === "done" ? "신청함 · 미신청으로" : "미신청 · 신청함으로 표시"}
          </button>
        </section>

        <section className="rounded-2xl bg-moss p-4 text-sm leading-6">
          <p>교직 합계 계획 {report.termCredits ? "" : ""}</p>
          <p>
            이론·소양·실습을 합친 교직 학점은 계획 포함{" "}
            {report.metrics.find((item) => item.id === "teaching-total")?.credits
              ? `${(
                  report.metrics.find((item) => item.id === "teaching-total")!.credits!.bucket.completed +
                  report.metrics.find((item) => item.id === "teaching-total")!.credits!.bucket.inProgress +
                  report.metrics.find((item) => item.id === "teaching-total")!.credits!.bucket.planned
                ).toFixed(0)} / ${state.targets.teachingTotal}`
              : ""}
            학점이다. 이론을 6과목보다 더 들으면 22를 넘긴다.
          </p>
        </section>
      </aside>
    </div>
  );
}
