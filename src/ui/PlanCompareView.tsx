import { useMemo, useState } from "react";
import type { AppState } from "../data/types.ts";
import { comparePlans, type TermCompareSection, type TermPlanList } from "../lib/compare.ts";
import { fmt } from "./parts.tsx";

function creditText(list: TermPlanList) {
  const warn = list.overExtra ? " · 22학점 넘음" : list.overRegular ? " · 19학점 넘음" : "";
  return `${list.credits}학점${warn}`;
}

function creditTone(list: TermPlanList) {
  if (list.overExtra) return "over-extra";
  if (list.overRegular) return "over-regular";
  return "";
}

function CourseList({ list }: { list: TermPlanList }) {
  if (list.courses.length === 0) return <p className="empty">이 학기에 넣은 과목이 없습니다.</p>;
  return (
    <ul className="compare-course-list">
      {list.courses.map((course) => (
        <li
          key={course.courseId}
          className={[
            "compare-course",
            course.cue ? `cue-${course.cue}` : "",
            course.differs ? "diff" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div>
            <div className="course-name">{course.name}</div>
            <div className="sub">
              {course.credits}학점
              {course.label ? ` · ${course.label}` : ""}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function TermBlock({ section }: { section: TermCompareSection }) {
  const body = (
    <div className="compare-term-grid" style={{ ["--plan-count" as string]: String(section.plans.length) }}>
      {section.plans.map((list) => (
        <div key={list.planId} className="compare-term-plan">
          <div className="compare-term-plan-h">
            <b>{list.name}</b>
            <span className={creditTone(list)}>{creditText(list)}</span>
          </div>
          <CourseList list={list} />
        </div>
      ))}
    </div>
  );

  if (section.shared) {
    return (
      <details className="compare-term card">
        <summary>
          <b>{section.label}</b>
          <span className="sub">모든 안이 같아요</span>
        </summary>
        {body}
      </details>
    );
  }

  return (
    <section className="compare-term card">
      <div className="compare-term-h">
        <b>{section.label}</b>
        {section.season ? <span className="sub">계절학기</span> : <span className="sub">기본 19 · 추가 22</span>}
        {section.sameAcrossPlans ? <span className="sub">모든 안이 같아요</span> : null}
      </div>
      {body}
    </section>
  );
}

export function PlanCompareView({
  state,
  onClose,
}: {
  state: AppState;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(() => state.plans.slice(0, Math.min(2, state.plans.length)).map((plan) => plan.id));
  const comparison = useMemo(() => comparePlans(state, picked), [state, picked]);

  function toggle(planId: string) {
    setPicked((prev) => {
      if (prev.includes(planId)) {
        if (prev.length <= 2) return prev;
        return prev.filter((id) => id !== planId);
      }
      if (prev.length >= 3) return [...prev.slice(1), planId];
      return [...prev, planId];
    });
  }

  return (
    <div className="compare-panel">
      <div className="section-h" style={{ marginTop: 0 }}>
        <h2>안 비교</h2>
        <div className="row no-print">
          <button className="btn" type="button" onClick={onClose}>
            계획으로 돌아가기
          </button>
        </div>
      </div>
      <p className="note">두세 안을 골라 학기 학점, 졸업 요건, 학기별 과목을 나란히 봅니다. 이미 들은 학기와 성적은 모든 안이 같습니다.</p>
      <div className="plan-switch" role="group" aria-label="비교할 안 고르기">
        {state.plans.map((plan) => {
          const on = picked.includes(plan.id);
          return (
            <button
              key={plan.id}
              className={on ? "plan-chip on" : "plan-chip"}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(plan.id)}
            >
              {plan.name}
            </button>
          );
        })}
      </div>
      {picked.length < 2 ? <p className="alert">비교하려면 안을 두 개 이상 골라 주세요.</p> : null}
      {comparison.columns.length >= 2 ? (
        <>
          <div className="compare-stack">
            {comparison.columns.map((column) => (
              <article key={column.planId} className="card">
                <h3>{column.name}</h3>
                <p>
                  <span className={column.graduatesBy282 ? "pill ok" : "pill warn"}>
                    {column.graduatesBy282 ? "2029년 2월 졸업 가능" : "2029년 2월 졸업 아직 부족"}
                  </span>
                </p>
                {column.requirements.map((cell) => (
                  <p key={cell.id} className={cell.met ? "sub" : "compare-short"}>
                    {cell.label} {fmt(cell.value)} / {fmt(cell.target)}
                    {cell.met ? "" : " · 부족"}
                  </p>
                ))}
              </article>
            ))}
          </div>
          <div className="compare-scroll compare-wide">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>항목</th>
                  {comparison.columns.map((column) => (
                    <th key={column.planId}>{column.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>2029년 2월 졸업</th>
                  {comparison.columns.map((column) => (
                    <td key={column.planId}>
                      <span className={column.graduatesBy282 ? "pill ok" : "pill warn"}>
                        {column.graduatesBy282 ? "가능" : "아직 부족"}
                      </span>
                      <div className="sub">{column.gradTerm ? `계획상 ${column.gradTerm}` : "졸업 요건이 아직 안 찹니다"}</div>
                    </td>
                  ))}
                </tr>
                {comparison.columns[0].requirements.map((row, rowIndex) => (
                  <tr key={row.id}>
                    <th>
                      {row.label} {fmt(row.target)}
                    </th>
                    {comparison.columns.map((column) => {
                      const cell = column.requirements[rowIndex];
                      return (
                        <td key={column.planId} className={cell.met ? "" : "compare-short"}>
                          {fmt(cell.value)} / {fmt(cell.target)}
                          {cell.met ? "" : " · 부족"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-h">
            <h2>학기별 과목</h2>
            <p>{comparison.diffCount ? `다른 과목 ${comparison.diffCount}개` : "고른 안의 과목과 학기가 같습니다."}</p>
          </div>
          <div className="compare-terms">
            {comparison.terms.map((section) => (
              <TermBlock key={section.termId} section={section} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
