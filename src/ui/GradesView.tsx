import type { AppState } from "../data/types.ts";
import { GRADE_LETTERS } from "../data/types.ts";
import type { Report } from "../lib/engine.ts";
import { coursesIn } from "../lib/engine.ts";
import { fmt } from "./parts.tsx";

export function GradesView({
  state,
  setState,
  report,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  report: Report;
}) {
  const byId = new Map(coursesIn(state).map((course) => [course.id, course]));
  const graded = state.placements.filter((item) => item.status === "completed" && item.grade && item.grade !== "P");

  function setScale(kind: "to100" | "toGpa", grade: string, value: number) {
    setState((prev) => ({ ...prev, scales: { ...prev.scales, [kind]: { ...prev.scales[kind], [grade]: value } } }));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section>
        <div className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-2xl bg-pine p-4 text-[#f6f1e6]">
            <p className="text-sm">전체 평점</p>
            <p className="mt-2 text-3xl tabular-nums">{report.gpa.overall ? fmt(report.gpa.overall.value) : "—"}</p>
            <p className="text-xs text-[#d5e4db]">4.5 만점 가정</p>
          </article>
          <article className="rounded-2xl border border-line bg-white p-4">
            <p className="text-sm">전공 100점</p>
            <p className="mt-2 text-3xl tabular-nums">{report.gpa.major100 ? fmt(report.gpa.major100.value) : "—"}</p>
            <p className="text-xs text-stone-500">{report.gpa.majorOk ? `기준 ${state.targets.majorScore}점 이상` : "성적 없음 또는 기준 미달"}</p>
          </article>
          <article className="rounded-2xl border border-line bg-white p-4">
            <p className="text-sm">교직 100점</p>
            <p className="mt-2 text-3xl tabular-nums">{report.gpa.teaching100 ? fmt(report.gpa.teaching100.value) : "—"}</p>
            <p className="text-xs text-stone-500">{report.gpa.teachingOk ? `기준 ${state.targets.teachingScore}점 이상` : "성적 없음 또는 기준 미달"}</p>
          </article>
        </div>
        <p className="mt-4 rounded-xl bg-clay px-3 py-2 text-sm leading-6">
          글자 성적을 100점으로 바꾸는 공식 표는 확인하지 못했다. 아래 숫자는 가정이고 바로 고칠 수 있다. 평점 4.5도 가정이다. 이수한 과목만 평균에 넣는다.
        </p>
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
          {graded.map((item) => {
            const course = byId.get(item.courseId);
            if (!course || !item.grade) return null;
            return (
              <li key={item.courseId} className="flex justify-between px-4 py-2 text-sm">
                <span>{course.name}</span>
                <span className="tabular-nums">{item.grade} · {course.credits}학점 · {state.scales.to100[item.grade] ?? "—"}점</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-semibold">환산표</h2>
        <div className="mt-3 grid grid-cols-[4rem_1fr_1fr] gap-2 text-sm">
          <span />
          <span>100점</span>
          <span>평점</span>
          {GRADE_LETTERS.filter((grade) => grade !== "P").map((grade) => (
            <div key={grade} className="col-span-3 grid grid-cols-subgrid items-center gap-2">
              <span>{grade}</span>
              <input className="rounded border border-line px-2 py-1" type="number" value={state.scales.to100[grade] ?? 0} onChange={(event) => setScale("to100", grade, Number(event.target.value))} />
              <input className="rounded border border-line px-2 py-1" type="number" step="0.1" value={state.scales.toGpa[grade] ?? 0} onChange={(event) => setScale("toGpa", grade, Number(event.target.value))} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
