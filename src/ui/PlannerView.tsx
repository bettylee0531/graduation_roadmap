import { useMemo, useState } from "react";
import { GROUP_LABELS, SNU_WINTER_IDS } from "../data/catalog.ts";
import { defaultState } from "../data/content.ts";
import type { AppState, Course, CourseGroup, PlacementStatus, TermId } from "../data/types.ts";
import { EDITABLE_TAGS, TAG_LABELS, TERMS } from "../data/types.ts";
import type { Report } from "../lib/engine.ts";
import { coursesIn, tagsOf, termLimit } from "../lib/engine.ts";
import { addEmptyPlan, deletePlan, duplicateSelectedPlan, isSharedTerm, renamePlan, restoreRecommendedFuture, selectPlan, selectedPlan } from "../lib/plans.ts";
import { groupClass, statusLabel } from "./parts.tsx";
import { PlanCompareView } from "./PlanCompareView.tsx";

const EDUTECH_REQUIRED_IDS = new Set([
  "BHGA18033",
  "BHGA32193",
  "BHGA48035",
  "BHGA48032",
  "BHGA48029",
  "BHGA67442",
  "BHGA61361",
]);

const TEACHING_PLAN_IDS = new Set([
  "BHAA09576",
  "BHAA57311",
  "BHAA16904",
  "BHAA48535",
  "BHAA09567",
  "BHAA09574",
  "BHAA65744",
  "BHAA09613",
  "BHAA39610",
  "BHAA48026",
  "BHAA45082",
  "BHAA09565",
  "BHAA09564",
]);

const ENGLISH_REQUIRED_IDS = new Set([
  "BHFA32603",
  "BHFA32605",
  "BHFA04238",
  "BHFA04265",
  "BHFA61439",
  "BHFA48186",
  "BHFA61437",
  "BHFA04268",
  "BHFA47952",
]);

function borderClass(courseId: string) {
  if (EDUTECH_REQUIRED_IDS.has(courseId)) return "placed req-edu";
  if (TEACHING_PLAN_IDS.has(courseId)) return "placed req-teach";
  if (ENGLISH_REQUIRED_IDS.has(courseId)) return "placed req-eng";
  return "placed";
}

export function PlannerView({
  state,
  setState,
  report,
}: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  report: Report;
}) {
  const courses = useMemo(() => coursesIn(state), [state]);
  const byId = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses]);
  const placed = useMemo(() => new Map(state.placements.map((item) => [item.courseId, item])), [state.placements]);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<"all" | CourseGroup>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropTerm, setDropTerm] = useState<TermId | null>(null);
  const [extraName, setExtraName] = useState("");
  const [extraCredits, setExtraCredits] = useState(3);
  const [extraGroup, setExtraGroup] = useState<CourseGroup>("elective");
  const [statusByTerm, setStatusByTerm] = useState<Partial<Record<TermId, PlacementStatus>>>({});
  const [compareOpen, setCompareOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [pendingDelete, setPendingDelete] = useState(false);
  const warned = new Set(report.warnings.filter((item) => item.tone === "bad").map((item) => item.courseId));
  const currentPlan = selectedPlan(state);

  const catalog = courses.filter((course) => {
    if (group !== "all" && course.group !== group) return false;
    const text = `${course.name} ${course.code} ${(course.aliases ?? []).join(" ")}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  function place(courseId: string, term: TermId, status?: PlacementStatus) {
    setState((prev) => {
      const existing = prev.placements.find((item) => item.courseId === courseId);
      if (existing) {
        return {
          ...prev,
          placements: prev.placements.map((item) =>
            item.courseId === courseId ? { ...item, term, status: status ?? item.status } : item,
          ),
        };
      }
      return {
        ...prev,
        placements: [...prev.placements, { courseId, term, status: status ?? "planned", grade: null }],
      };
    });
  }

  function patch(courseId: string, next: Partial<(typeof state.placements)[number]>) {
    setState((prev) => ({
      ...prev,
      placements: prev.placements.map((item) => (item.courseId === courseId ? { ...item, ...next } : item)),
    }));
  }

  function remove(courseId: string) {
    setState((prev) => ({ ...prev, placements: prev.placements.filter((item) => item.courseId !== courseId) }));
    setOpenId(null);
  }

  function addExtra() {
    const name = extraName.trim();
    if (!name) return;
    const id = `EXTRA-${Date.now()}`;
    const course: Course = {
      id,
      code: id,
      name,
      credits: extraCredits,
      group: extraGroup,
      division: extraGroup === "teaching" ? "교직" : "인정",
      yearTerm: "—",
      offered: [1, 2],
      tags: [],
      prereqs: [],
      note: "직접 추가한 과목",
    };
    setState((prev) => ({ ...prev, customCourses: [...prev.customCourses, course] }));
    setExtraName("");
  }

  const openCourse = openId ? byId.get(openId) : undefined;
  const openPlacement = openId ? placed.get(openId) : undefined;
  const sim = report.simulation;

  if (compareOpen) {
    return <PlanCompareView state={state} onClose={() => setCompareOpen(false)} />;
  }

  return (
    <>
      <div className="section-h">
        <h2>학기별 수강 계획</h2>
        <div className="row no-print">
          <button
            className="btn"
            type="button"
            onClick={() =>
              setState((prev) => restoreRecommendedFuture(prev, defaultState().placements, defaultState().extraCredit))
            }
          >
            권장 계획 다시 넣기
          </button>
          <button className="btn" type="button" onClick={() => window.print()}>
            인쇄 / PDF
          </button>
        </div>
      </div>
      <div className="plan-toolbar no-print">
        <div className="plan-switch" role="tablist" aria-label="수강 계획 안">
          {state.plans.map((plan) => (
            <button
              key={plan.id}
              className={plan.id === state.selectedPlanId ? "plan-chip on" : "plan-chip"}
              type="button"
              role="tab"
              aria-selected={plan.id === state.selectedPlanId}
              onClick={() => {
                setPendingDelete(false);
                setRenaming(false);
                setState((prev) => selectPlan(prev, plan.id));
              }}
            >
              {plan.name}
            </button>
          ))}
        </div>
        <div className="row">
          <button className="btn small" type="button" onClick={() => setState((prev) => addEmptyPlan(prev))}>
            + 새 안
          </button>
          <button className="btn small" type="button" onClick={() => setState((prev) => duplicateSelectedPlan(prev))}>
            복사해서 새 안
          </button>
          <button
            className="btn small"
            type="button"
            onClick={() => {
              setRenameValue(currentPlan.name);
              setRenaming(true);
              setPendingDelete(false);
            }}
          >
            이름 바꾸기
          </button>
          <button
            className="btn small danger"
            type="button"
            disabled={state.plans.length <= 1}
            onClick={() => {
              setPendingDelete(true);
              setRenaming(false);
            }}
          >
            이 안 지우기
          </button>
          <button
            className="btn small primary"
            type="button"
            disabled={state.plans.length < 2}
            onClick={() => setCompareOpen(true)}
          >
            안 비교
          </button>
        </div>
        <p className="sub">
          지금 보는 안은 <b>{currentPlan.name}</b>입니다. 26-1, 26-2와 성적은 모든 안이 같고, 26겨울부터의 계획만 안마다 다를 수 있습니다.
        </p>
        {renaming ? (
          <form
            className="row"
            onSubmit={(event) => {
              event.preventDefault();
              setState((prev) => renamePlan(prev, prev.selectedPlanId, renameValue));
              setRenaming(false);
            }}
          >
            <label className="field">
              안 이름
              <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
            </label>
            <button className="btn small primary" type="submit">
              저장
            </button>
            <button className="btn small" type="button" onClick={() => setRenaming(false)}>
              취소
            </button>
          </form>
        ) : null}
        {pendingDelete ? (
          <div className="alert">
            {currentPlan.name}을 지울까요? 이 안에만 있던 앞으로의 계획은 사라지고, 이미 들은 학기와 성적은 그대로입니다.
            <div className="row" style={{ marginTop: 8 }}>
              <button
                className="btn small danger"
                type="button"
                onClick={() => {
                  setState((prev) => deletePlan(prev, prev.selectedPlanId));
                  setPendingDelete(false);
                }}
              >
                지우기
              </button>
              <button className="btn small" type="button" onClick={() => setPendingDelete(false)}>
                취소
              </button>
            </div>
          </div>
        ) : null}
        {state.plans.length < 2 ? <p className="sub">안이 두 개 이상이면 서로 비교할 수 있습니다. 복사해서 새 안을 만들어 보세요.</p> : null}
      </div>
      <p className="plan-legend">
        <span className="swatch edu">빨간 테두리: 교육공학 전필</span>
        <span className="swatch teach">초록 테두리: 교직</span>
        <span className="swatch eng">파란 테두리: 영어교육 기본이수·교과교육</span>
      </p>
      <div className="alerts">
        {report.warnings.filter((item) => item.tone === "bad").length ? (
          report.warnings
            .filter((item) => item.tone === "bad")
            .map((item) => (
              <div key={item.id} className="alert bad">
                {item.text}
              </div>
            ))
        ) : (
          <div className="alert ok">학점 한도, 개설 학기, 선수 순서 경고가 없습니다.</div>
        )}
        {report.warnings.some((item) => item.tone === "info") ? (
          <div className="alert">
            계절학기 배치 {report.warnings.filter((item) => item.tone === "info").length}건은 실제 개설 여부를 확인하면 됩니다.
          </div>
        ) : null}
      </div>
      <p className="note">
        졸업 요건이 채워지는 학기 — 총학점·양 전공: <b>{sim.gradTerm ?? "아직"}</b> · 교직 22: <b>{sim.teachTerm ?? "아직"}</b> · 영어 정교사 학점:{" "}
        <b>{sim.licenseTerm ?? "아직"}</b>. 영어교육 선수과목은 뒤 과목을 들을 때만 앞 과목을 먼저 이수하면 되는 순서 조건입니다.
      </p>
      <div className="planner" style={{ marginTop: 12 }}>
        <aside className="card pool">
          <label className="field">
            과목 찾기
            <input className="pool-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="이름, 학수번호" />
          </label>
          <div className="row" style={{ marginBottom: 8 }}>
            <select value={group} onChange={(event) => setGroup(event.target.value as "all" | CourseGroup)}>
              <option value="all">전체</option>
              <option value="edutech">교육공학</option>
              <option value="english">영어교육</option>
              <option value="teaching">교직</option>
              <option value="elective">일반선택</option>
              <option value="general">교양</option>
            </select>
          </div>
          {catalog.map((course) => (
            <div
              key={course.id}
              className={placed.has(course.id) ? "chip used" : "chip"}
              draggable
              onDragStart={(event) => event.dataTransfer.setData("text/plain", course.id)}
            >
              <div>
                <div>{course.name}</div>
                <div className="meta">
                  {course.code} · {course.credits}학점 · {course.yearTerm}
                </div>
              </div>
              <span className={`pill ${groupClass(course.group)}`}>{course.division}</span>
            </div>
          ))}
          {catalog.length === 0 ? <p className="empty">찾는 과목이 없습니다.</p> : null}
          <hr className="sep" />
          <p className="sub">목록에 없는 과목, 타 대학 교류</p>
          <div className="split" style={{ marginTop: 6 }}>
            <input value={extraName} onChange={(event) => setExtraName(event.target.value)} placeholder="과목명" />
            <input
              className="small-input"
              type="number"
              min={1}
              max={6}
              value={extraCredits}
              onChange={(event) => setExtraCredits(Number(event.target.value) || 3)}
            />
          </div>
          <div className="split" style={{ marginTop: 6 }}>
            <select value={extraGroup} onChange={(event) => setExtraGroup(event.target.value as CourseGroup)}>
              <option value="edutech">교육공학</option>
              <option value="english">영어교육</option>
              <option value="teaching">교직</option>
              <option value="elective">일반선택</option>
              <option value="general">교양</option>
            </select>
            <button className="btn small" type="button" onClick={addExtra}>
              목록에 추가
            </button>
          </div>
        </aside>
        <div className="terms">
          {TERMS.map((term) => {
            const items = state.placements.filter((item) => item.term === term.id);
            const credits = report.termCredits[term.id];
            const cap = termLimit(state, term.id);
            const over = cap !== null && credits > cap;
            const check = report.extraCredit.find((item) => item.termId === term.id);
            return (
              <section key={term.id} className="term">
                <div className="term-h">
                  <b>
                    {term.label}
                    {isSharedTerm(term.id) ? <span className="shared-mark"> 모든 안 공통</span> : null}
                  </b>
                  <span className={over ? "cr over" : "cr"}>
                    {credits}
                    {cap !== null ? ` / ${cap}` : ""}
                  </span>
                </div>
                <div
                  className={dropTerm === term.id ? "drop over" : "drop"}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropTerm(term.id);
                  }}
                  onDragLeave={() => setDropTerm(null)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDropTerm(null);
                    const id = event.dataTransfer.getData("text/plain");
                    if (id) place(id, term.id, statusByTerm[term.id] ?? "planned");
                  }}
                >
                  {items.length === 0 ? <div className="empty">여기로 끌어다 놓으세요.</div> : null}
                  {items.map((item) => {
                    const course = byId.get(item.courseId);
                    if (!course) return null;
                    return (
                      <div
                        key={item.courseId}
                        className={borderClass(course.id)}
                        draggable
                        onDragStart={(event) => event.dataTransfer.setData("text/plain", course.id)}
                        onClick={() => setOpenId(course.id)}
                        style={warned.has(course.id) ? { outline: "1px solid #c1232c" } : undefined}
                      >
                        <div>
                          <div className="course-name">{course.name}</div>
                          <div className="sub">
                            {course.credits}학점 · {course.division} · {statusLabel(item.status)}
                            {item.grade ? ` · ${item.grade}` : ""}
                            {term.id === "26-w" && SNU_WINTER_IDS.has(course.id) ? " · 서울대 교직" : ""}
                          </div>
                        </div>
                        <button
                          className="x"
                          type="button"
                          title="빼기"
                          onClick={(event) => {
                            event.stopPropagation();
                            remove(course.id);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="row" style={{ padding: "0 8px 8px" }}>
                  {term.kind === "regular" ? (
                    <label className="sub">
                      <input
                        type="checkbox"
                        checked={Boolean(state.extraCredit[term.id])}
                        onChange={(event) =>
                          setState((prev) => ({
                            ...prev,
                            extraCredit: { ...prev.extraCredit, [term.id]: event.target.checked },
                          }))
                        }
                      />{" "}
                      추가학점
                    </label>
                  ) : (
                    <span className="sub">계절학기</span>
                  )}
                  <label className="sub">
                    한도{" "}
                    <input
                      className="small-input"
                      type="number"
                      min={0}
                      max={30}
                      value={state.termCaps[term.id] ?? (term.kind === "regular" ? state.targets.regularCreditCap : "")}
                      onChange={(event) =>
                        setState((prev) => ({
                          ...prev,
                          termCaps: { ...prev.termCaps, [term.id]: Math.max(0, Number(event.target.value) || 0) },
                        }))
                      }
                    />
                  </label>
                  <select
                    className="small-status"
                    value={statusByTerm[term.id] ?? "planned"}
                    onChange={(event) =>
                      setStatusByTerm((prev) => ({ ...prev, [term.id]: event.target.value as PlacementStatus }))
                    }
                  >
                    <option value="planned">계획으로 넣기</option>
                    <option value="in_progress">수강 중으로 넣기</option>
                    <option value="completed">이수로 넣기</option>
                  </select>
                </div>
                {term.kind === "regular" && check && check.status !== "na" ? (
                  <p className="sub" style={{ padding: "0 12px 10px" }}>
                    {check.status === "unknown"
                      ? "추가학점은 성적 입력 후 확인"
                      : check.status === "eligible"
                        ? `직전 ${check.credits}학점 · 평점 ${check.gpa?.toFixed(2)} · 추가학점 가능`
                        : `직전 ${check.credits}학점 · 평점 ${check.gpa?.toFixed(2) ?? "-"} · 추가학점 불가`}
                  </p>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
      {openCourse && openPlacement ? (
        <div className="card editor">
          <h3>{openCourse.name}</h3>
          <p className="sub">{openCourse.note}</p>
          <div className="grid-3" style={{ marginTop: 10 }}>
            <label className="field">
              학기
              <select value={openPlacement.term} onChange={(event) => patch(openCourse.id, { term: event.target.value as TermId })}>
                {TERMS.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              상태
              <select
                value={openPlacement.status}
                onChange={(event) => patch(openCourse.id, { status: event.target.value as PlacementStatus })}
              >
                <option value="completed">이수</option>
                <option value="in_progress">수강 중</option>
                <option value="planned">계획</option>
              </select>
            </label>
            <label className="field">
              성적
              <select
                value={openPlacement.grade ?? ""}
                onChange={(event) => patch(openCourse.id, { grade: event.target.value || null })}
              >
                <option value="">없음</option>
                {Object.keys(state.scales.toGpa).map((grade) => (
                  <option key={grade}>{grade}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            {EDITABLE_TAGS.map((tag) => (
              <label key={tag} className="sub">
                <input
                  type="checkbox"
                  checked={tagsOf(openCourse, state).includes(tag)}
                  onChange={(event) => {
                    const current = new Set(tagsOf(openCourse, state));
                    if (event.target.checked) current.add(tag);
                    else current.delete(tag);
                    setState((prev) => ({ ...prev, tagOverrides: { ...prev.tagOverrides, [openCourse.id]: [...current] } }));
                  }}
                />{" "}
                {TAG_LABELS[tag]}
              </label>
            ))}
          </div>
          <p className="sub" style={{ marginTop: 8 }}>
            {GROUP_LABELS[openCourse.group]} · {openCourse.credits}학점
          </p>
        </div>
      ) : null}
    </>
  );
}
