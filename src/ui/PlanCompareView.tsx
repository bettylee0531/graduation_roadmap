import { useMemo, useState } from "react";
import type { AppState, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import { comparePlans } from "../lib/compare.ts";
import { fmt } from "./parts.tsx";

function termLabel(termId: TermId | null) {
  if (!termId) return "없음";
  return TERMS.find((term) => term.id === termId)?.label ?? termId;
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
      <p className="note">두세 안을 골라 학기 학점, 졸업 요건, 과목 차이를 나란히 봅니다. 이미 들은 학기와 성적은 모든 안이 같습니다.</p>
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
                {column.termCredits.map((cell) => {
                  const tone = cell.overExtra ? "over-extra" : cell.overRegular ? "over-regular" : "";
                  return (
                    <p key={cell.termId} className={tone}>
                      {cell.label} {cell.credits}학점
                      {cell.overExtra ? " · 22학점 넘음" : cell.overRegular ? " · 19학점 넘음" : ""}
                    </p>
                  );
                })}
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
                {TERMS.map((term, termIndex) => (
                  <tr key={term.id}>
                    <th>
                      {term.label}
                      {term.kind === "regular" ? <div className="sub">기본 19 · 추가 22</div> : <div className="sub">계절학기</div>}
                    </th>
                    {comparison.columns.map((column) => {
                      const cell = column.termCredits[termIndex];
                      const tone = cell.overExtra ? "over-extra" : cell.overRegular ? "over-regular" : "";
                      return (
                        <td key={column.planId} className={tone}>
                          {cell.credits}학점
                          {cell.overExtra ? " · 22학점 넘음" : cell.overRegular ? " · 19학점 넘음" : ""}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-h">
            <h2>과목 차이</h2>
            <p>한 안에만 있거나, 안마다 학기가 다른 과목입니다.</p>
          </div>
          {comparison.diffs.length === 0 ? (
            <div className="alert ok">고른 안의 과목과 학기가 같습니다.</div>
          ) : (
            <>
              <div className="compare-stack">
                {comparison.diffs.map((diff) => (
                  <article key={diff.courseId} className="card">
                    <b>{diff.name}</b>
                    <p className="sub">{diff.kind === "only" ? "한쪽에만 있음" : "학기가 다름"}</p>
                    {comparison.columns.map((column) => (
                      <p key={column.planId}>
                        {column.name}: {termLabel(diff.byPlan[column.planId] ?? null)}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
              <div className="compare-scroll compare-wide">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>과목</th>
                      <th>차이</th>
                      {comparison.columns.map((column) => (
                        <th key={column.planId}>{column.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.diffs.map((diff) => (
                      <tr key={diff.courseId}>
                        <td className="course-name">{diff.name}</td>
                        <td>{diff.kind === "only" ? "한쪽에만 있음" : "학기가 다름"}</td>
                        {comparison.columns.map((column) => (
                          <td key={column.planId}>{termLabel(diff.byPlan[column.planId] ?? null)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
