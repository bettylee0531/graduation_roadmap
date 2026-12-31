import { useMemo, useState } from "react";
import { GRADE_LETTERS, GROUP_LABELS, TERMS } from "../data/types.ts";
import type { AppState, Placement, PlacementStatus, TermId } from "../data/types.ts";
import { coursesIn, filled, metricById, tagsOf } from "../lib/engine.ts";
import type { Average, Report } from "../lib/engine.ts";
import { parsePaste } from "../lib/paste.ts";
import { selectedPlan } from "../lib/plans.ts";
import { bucketDone, bucketPlan, fmt, fmtGpa, groupClass, Kpi, ProgressBar, statusLabel } from "./parts.tsx";

const STATUS_OPTIONS: PlacementStatus[] = ["completed", "in_progress", "planned"];

function calculatorGrades(state: AppState, current: string | null) {
  const known = GRADE_LETTERS.filter(
    (grade) => grade !== "P" && (grade in state.scales.toGpa || grade in state.scales.to100),
  );
  const extras = [...new Set([...Object.keys(state.scales.toGpa), ...Object.keys(state.scales.to100)])].filter(
    (grade) => !known.includes(grade as (typeof GRADE_LETTERS)[number]),
  );
  const grades = [...known, ...extras];
  if (current && !grades.includes(current)) grades.push(current);
  return grades;
}

function patchPlacement(placements: Placement[], courseId: string, next: Partial<Placement>) {
  return placements.map((item) => (item.courseId === courseId ? { ...item, ...next } : item));
}

function gpaText(item: Average | null) {
  if (!item) return "성적 있는 이수 과목이 없습니다.";
  return `${item.value.toFixed(2)} / 4.5 · ${item.credits}학점`;
}

function score100(item: Average | null) {
  return item ? `${item.value.toFixed(1)}점` : "—";
}

export function DashboardView({
  state,
  setState,
  report,
  onToast,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  report: Report;
  onToast: (message: string) => void;
}) {
  const courses = useMemo(() => coursesIn(state), [state]);
  const byId = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses]);
  const [paste, setPaste] = useState("");
  const [pasteTerm, setPasteTerm] = useState<TermId>("26-2");
  const [pasteStatus, setPasteStatus] = useState<PlacementStatus>("completed");
  const [pasteResult, setPasteResult] = useState<string | null>(null);

  const total = metricById(report, "total");
  const edu = metricById(report, "edutech");
  const eng = metricById(report, "english");
  const teach = metricById(report, "teaching-total");
  const sim = report.simulation;

  function addDate() {
    const title = window.prompt("알림 이름", "수강신청");
    if (!title) return;
    const date = window.prompt("날짜 (YYYY-MM-DD)", "2027-08-01");
    if (!date) return;
    setState((prev) => ({
      ...prev,
      dates: [...prev.dates, { id: `d${Date.now()}`, date, title, note: "" }],
    }));
  }

  function applyPaste() {
    const { found, missed } = parsePaste(paste, courses);
    let added = 0;
    let skipped = 0;
    setState((prev) => {
      const next = [...prev.placements];
      for (const hit of found) {
        if (next.some((item) => item.courseId === hit.course.id)) {
          skipped += 1;
          const index = next.findIndex((item) => item.courseId === hit.course.id);
          if (index >= 0 && hit.grade) {
            next[index] = { ...next[index], grade: hit.grade, status: pasteStatus, term: pasteTerm };
          }
          continue;
        }
        next.push({
          courseId: hit.course.id,
          term: pasteTerm,
          status: pasteStatus,
          grade: hit.grade || null,
        });
        added += 1;
      }
      return { ...prev, placements: next };
    });
    const message =
      `넣음 ${added}과목, 이미 있어서 성적·학기를 갱신하거나 건너뜀 ${skipped}과목.` +
      (missed.length ? ` 목록에 없는 줄: ${missed.join(" / ")}.` : "");
    setPasteResult(message);
    onToast(`${added}과목을 넣었습니다.`);
  }

  function setGrade(courseId: string, grade: string | null) {
    setState((prev) => ({
      ...prev,
      placements: prev.placements.map((item) => {
        if (item.courseId !== courseId) return item;
        const next: Placement = { ...item, grade };
        if (grade && (item.status === "in_progress" || item.status === "planned")) {
          next.status = "completed";
        }
        return next;
      }),
    }));
  }

  function setStatus(courseId: string, status: PlacementStatus) {
    setState((prev) => ({
      ...prev,
      placements: patchPlacement(prev.placements, courseId, { status }),
    }));
  }

  function exportTable() {
    const lines = ["학기\t과목\t영역\t학점\t성적\t상태"];
    for (const item of state.placements) {
      const course = byId.get(item.courseId);
      const term = TERMS.find((entry) => entry.id === item.term);
      lines.push(
        [term?.label ?? item.term, course?.name ?? item.courseId, course ? GROUP_LABELS[course.group] : "", course?.credits ?? "", item.grade ?? "", item.status].join("\t"),
      );
    }
    lines.push("");
    lines.push(`총이수\t${fmt(bucketDone(total.credits!.bucket) + state.targets.transferCredits)}\t계획포함\t${fmt(filled(total.credits!.bucket))}`);
    navigator.clipboard.writeText(lines.join("\n")).then(
      () => onToast("표를 클립보드에 복사했습니다."),
      () => onToast("복사에 실패했습니다. 인쇄로 내보내 주세요."),
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date();
  soon.setDate(soon.getDate() + 60);
  const soonIso = soon.toISOString().slice(0, 10);

  return (
    <>
      <p className="note" style={{ marginTop: 0 }}>
        지금 보는 수강 계획은 <b>{selectedPlan(state).name}</b>입니다. 다른 안은 수강 계획 탭에서 고를 수 있습니다.
      </p>
      <div className="kpis">
        <Kpi
          label="총 이수"
          value={fmt(bucketDone(total.credits!.bucket))}
          unit={`/ ${state.targets.totalCredits}`}
          sub={`계획 포함 ${fmt(filled(total.credits!.bucket))} · 편입 ${state.targets.transferCredits} 포함`}
        />
        <Kpi
          label="전체 평점"
          value={fmtGpa(report.gpa.overall?.value)}
          sub={report.gpa.overall ? `26-1 성적 기준 · ${report.gpa.overall.credits}학점` : "성적 있는 학기만 계산"}
        />
        <Kpi
          label="교육공학"
          value={fmt(bucketDone(edu.credits!.bucket))}
          unit={`/ ${state.targets.edutechMajor}`}
          sub={`계획 ${fmt(bucketPlan(edu.credits!.bucket))} · 남음 ${fmt(Math.max(0, state.targets.edutechMajor - filled(edu.credits!.bucket)))}`}
        />
        <Kpi
          label="영어교육"
          value={fmt(bucketDone(eng.credits!.bucket))}
          unit={`/ ${state.targets.englishMajor}`}
          sub={`계획 ${fmt(bucketPlan(eng.credits!.bucket))} · 남음 ${fmt(Math.max(0, state.targets.englishMajor - filled(eng.credits!.bucket)))}`}
        />
        <Kpi
          label="교직"
          value={fmt(bucketDone(teach.credits!.bucket))}
          unit={`/ ${state.targets.teachingTotal}`}
          sub={`계획 ${fmt(bucketPlan(teach.credits!.bucket))} · 전공 학점에 넣지 않음`}
        />
        <Kpi
          label="졸업 시점"
          value={sim.gradTerm ?? "미정"}
          sub={sim.gradTerm ? "계획대로면 이 학기에 140·전공이 찹니다" : "계획을 더 채워야 합니다"}
        />
      </div>

      <div className="section-h">
        <h2>영역별 학점</h2>
        <p>진한 막대는 이수·수강 중, 옅은 막대는 계획. 한 과목은 총학점에 한 번만 더합니다.</p>
      </div>
      <div className="bars">
        <ProgressBar
          label="총학점"
          done={bucketDone(total.credits!.bucket)}
          plan={bucketPlan(total.credits!.bucket)}
          need={state.targets.totalCredits}
          color="#1751D0"
          extra={`편입 인정 ${state.targets.transferCredits}학점에는 전공·교직이 없습니다.`}
        />
        <ProgressBar
          label="교육공학 전공"
          done={bucketDone(edu.credits!.bucket)}
          plan={bucketPlan(edu.credits!.bucket)}
          need={state.targets.edutechMajor}
          color="#1751D0"
          extra={`전필 ${fmt(filled(metricById(report, "edutech-required").credits!.bucket))} / 21 · 전선 ${fmt(filled(metricById(report, "edutech-elective").credits!.bucket))} / 29. 교직 학점은 넣지 않습니다.`}
        />
        <ProgressBar
          label="영어교육 다전공"
          done={bucketDone(eng.credits!.bucket)}
          plan={bucketPlan(eng.credits!.bucket)}
          need={state.targets.englishMajor}
          color="#E2661E"
          extra="50학점만 채우면 됩니다. 기본이수 7과목 21학점과 교과교육 3과목 9학점이 이 안에 들어갑니다."
        />
        <ProgressBar
          label="교직"
          done={bucketDone(teach.credits!.bucket)}
          plan={bucketPlan(teach.credits!.bucket)}
          need={state.targets.teachingTotal}
          color="#0E9E8F"
          extra="교직이론 12 + 교직소양 6 + 교육실습 4. 전공 학점에 들어가지 않습니다."
        />
        <ProgressBar
          label="편입 인정"
          done={state.targets.transferCredits}
          plan={0}
          need={state.targets.transferCredits}
          color="#9117D0"
          extra="76학점은 전공·교직이 아닌 인정 학점입니다. 총학점에만 더합니다."
        />
      </div>

      <div className="section-h">
        <h2>계획대로 들으면</h2>
        <p>이수·수강 중·계획을 학기 순으로 쌓은 결과입니다.</p>
      </div>
      <div className="sim">
        {sim.steps.map((step) => (
          <div key={step.termId} className={step.totalOk && step.eduOk && step.engOk ? "step hit" : "step"}>
            <b>{step.label}</b>
            <span>
              총 {fmt(step.total)} · 교공 {fmt(step.edu)} · 영교 {fmt(step.eng)} · 교직 {fmt(step.teach)}
            </span>
          </div>
        ))}
      </div>
      <div className="note">
        교육공학 50학점 완료 예상: <b>{sim.eduTerm ?? "계획 부족"}</b> · 영어교육 50학점: <b>{sim.engTerm ?? "계획 부족"}</b> · 교직 22학점:{" "}
        <b>{sim.teachTerm ?? "계획 부족"}</b> · 영어 정교사 학점 요건: <b>{sim.licenseTerm ?? "계획 부족"}</b>. 성적이 없는 계획은 평균 요건을 아직 확인하지 않습니다.
      </div>

      <div className="grid-2" style={{ marginTop: 12 }}>
        <div className="card">
          <div className="section-h" style={{ marginTop: 0 }}>
            <h2>성적 계산</h2>
          </div>
          <GpaRow label="전체" gpa={report.gpa.overall} />
          <GpaRow label="교육공학" gpa={report.gpa.edutech} score={report.gpa.edutech100} min={state.targets.majorScore} />
          <GpaRow label="영어교육" gpa={report.gpa.english} score={report.gpa.english100} min={state.targets.majorScore} />
          <GpaRow label="전공 합산" gpa={null} score={report.gpa.major100} min={state.targets.majorScore} hideGpa />
          <GpaRow label="교직" gpa={report.gpa.teaching} score={report.gpa.teaching100} min={state.targets.teachingScore} />
          <p className="note">100점 환산표는 가정이며 설정에서 고칠 수 있습니다. 수강 중·계획 과목은 평균에서 빠집니다.</p>
        </div>
        <div className="card">
          <div className="section-h" style={{ marginTop: 0 }}>
            <h2>다가오는 날짜</h2>
            <p className="no-print">
              <button className="btn small" type="button" onClick={addDate}>
                날짜 추가
              </button>
            </p>
          </div>
          {[...state.dates]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((item) => {
              const past = item.date < today;
              const near = !past && item.date <= soonIso;
              return (
                <div className="check" key={item.id}>
                  <div style={{ flex: 1 }}>
                    <div className="t">
                      {item.title} {past ? <span className="pill muted">지남</span> : near ? <span className="pill warn">60일 안</span> : null}
                    </div>
                    <div className="d">
                      {item.date}
                      {item.note ? ` · ${item.note}` : ""}
                    </div>
                  </div>
                  <button
                    className="btn small danger no-print"
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, dates: prev.dates.filter((entry) => entry.id !== item.id) }))}
                  >
                    삭제
                  </button>
                </div>
              );
            })}
        </div>
      </div>

      <div className="section-h">
        <h2>성적 입력</h2>
        <p>표에서 성적과 상태를 바로 고치거나, 과목명과 성적을 붙여 넣어 분류합니다.</p>
      </div>
      <div className="card">
        <div className="grid-2">
          <label className="field">
            붙여넣기
            <textarea
              value={paste}
              onChange={(event) => setPaste(event.target.value)}
              placeholder={"교육공학 A\n영어교육학입문 B+\n한 줄에 과목명, 학점, 성적 순. 학점·성적은 없어도 됩니다."}
            />
          </label>
          <div>
            <div className="split">
              <label className="field">
                넣을 학기
                <select value={pasteTerm} onChange={(event) => setPasteTerm(event.target.value as TermId)}>
                  {TERMS.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                상태
                <select value={pasteStatus} onChange={(event) => setPasteStatus(event.target.value as PlacementStatus)}>
                  <option value="completed">이수</option>
                  <option value="in_progress">수강 중</option>
                  <option value="planned">계획</option>
                </select>
              </label>
            </div>
            <div className="row no-print" style={{ marginTop: 10 }}>
              <button className="btn primary" type="button" onClick={applyPaste}>
                분류해서 넣기
              </button>
              <button className="btn" type="button" onClick={exportTable}>
                표로 복사
              </button>
              <button className="btn" type="button" onClick={() => window.print()}>
                인쇄 / PDF
              </button>
            </div>
            {pasteResult ? <div className="note">{pasteResult}</div> : null}
          </div>
        </div>
        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>학기</th>
                <th>과목</th>
                <th>영역</th>
                <th className="num">학점</th>
                <th>성적</th>
                <th>상태</th>
                <th>겹침</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {state.placements
                .slice()
                .sort((a, b) => TERMS.findIndex((term) => term.id === a.term) - TERMS.findIndex((term) => term.id === b.term))
                .map((item) => {
                  const course = byId.get(item.courseId);
                  const tags = course ? tagsOf(course, state) : [];
                  const notes = [
                    tags.includes("basic-edu") ? "교육학 기본이수" : "",
                    tags.includes("basic-eng") ? "영어 기본이수" : "",
                    tags.includes("subject-edutech") || tags.includes("subject-english") ? "교과교육" : "",
                    tags.includes("native-english") || tags.includes("native-edutech") ? "원어강의" : "",
                  ].filter(Boolean);
                  return (
                    <tr key={`${item.term}-${item.courseId}`}>
                      <td>{TERMS.find((term) => term.id === item.term)?.label ?? item.term}</td>
                      <td>
                        <div className="course-name">{course?.name ?? item.courseId}</div>
                        <div className="sub">
                          {course?.code} {course?.division ? `· ${course.division}` : ""}
                        </div>
                      </td>
                      <td>
                        <span className={`pill ${groupClass(course?.group)}`}>{course ? GROUP_LABELS[course.group] : "—"}</span>
                      </td>
                      <td className="num">{course?.credits ?? ""}</td>
                      <td>
                        <select
                          className="table-select"
                          aria-label={`${course?.name ?? item.courseId} 성적`}
                          value={item.grade ?? ""}
                          onChange={(event) => setGrade(item.courseId, event.target.value || null)}
                        >
                          <option value="">—</option>
                          {calculatorGrades(state, item.grade).map((grade) => (
                            <option key={grade} value={grade}>
                              {grade}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className="table-select"
                          aria-label={`${course?.name ?? item.courseId} 상태`}
                          value={item.status}
                          onChange={(event) => setStatus(item.courseId, event.target.value as PlacementStatus)}
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {statusLabel(status)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="sub">{notes.length ? notes.join(" · ") : "—"}</td>
                      <td>
                        <button
                          className="btn small danger no-print"
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              placements: prev.placements.filter((entry) => entry.courseId !== item.courseId),
                            }))
                          }
                        >
                          빼기
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function GpaRow({
  label,
  gpa,
  score,
  min,
  hideGpa,
}: {
  label: string;
  gpa: Average | null;
  score?: Average | null;
  min?: number;
  hideGpa?: boolean;
}) {
  const value = score ?? gpa;
  const ok = min != null && value ? value.value + 0.05 >= min : null;
  return (
    <div className="check">
      <div>
        <div className="t">
          {label}{" "}
          {min != null ? (
            value ? (
              <span className={ok ? "pill ok" : "pill bad"}>{ok ? "기준 위" : "기준 미달"}</span>
            ) : (
              <span className="pill muted">성적 없음</span>
            )
          ) : null}
        </div>
        <div className="d">
          {hideGpa ? `환산 ${score100(score ?? null)}` : gpaText(gpa)}
          {score && !hideGpa ? ` · 환산 ${score100(score)}` : ""}
          {min != null ? ` · 기준 ${min}점` : ""}
        </div>
      </div>
    </div>
  );
}
