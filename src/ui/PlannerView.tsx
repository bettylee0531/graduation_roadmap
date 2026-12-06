import { useMemo, useState } from "react";
import { GROUP_LABELS, SNU_WINTER_IDS } from "../data/catalog.ts";
import { defaultState } from "../data/content.ts";
import type { AppState, Course, PlacementStatus, TermId } from "../data/types.ts";
import { EDITABLE_TAGS, TAG_LABELS, TERMS } from "../data/types.ts";
import type { Report } from "../lib/engine.ts";
import { coursesIn, tagsOf } from "../lib/engine.ts";

const STATUS_LABEL: Record<PlacementStatus, string> = {
  completed: "이수",
  in_progress: "수강 중",
  planned: "계획",
};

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
  const [group, setGroup] = useState<"all" | Course["group"]>("all");
  const [addTerm, setAddTerm] = useState<TermId>("27-1");
  const [openId, setOpenId] = useState<string | null>(null);
  const warned = new Set(report.warnings.filter((item) => item.tone === "bad").map((item) => item.courseId));

  const catalog = courses.filter((course) => {
    if (group !== "all" && course.group !== group) return false;
    const text = `${course.name} ${course.code}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  function place(courseId: string, term: TermId) {
    setState((prev) => {
      const existing = prev.placements.find((item) => item.courseId === courseId);
      if (existing) {
        return {
          ...prev,
          placements: prev.placements.map((item) => (item.courseId === courseId ? { ...item, term } : item)),
        };
      }
      return { ...prev, placements: [...prev.placements, { courseId, term, status: "planned", grade: null }] };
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

  function setTags(courseId: string, tag: string, on: boolean) {
    setState((prev) => {
      const course = coursesIn(prev).find((item) => item.id === courseId);
      if (!course) return prev;
      const current = new Set(tagsOf(course, prev));
      if (on) current.add(tag);
      else current.delete(tag);
      return { ...prev, tagOverrides: { ...prev.tagOverrides, [courseId]: [...current] } };
    });
  }

  const openCourse = openId ? byId.get(openId) : undefined;
  const openPlacement = openId ? placed.get(openId) : undefined;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm leading-6 text-stone-600">
          정규학기 기본 상한은 19학점이다. 직전 재학학기에 15학점 이상 이수하고 평점평균 3.7 이상이면 추가학점으로 3학점, 즉 22학점까지 들을 수 있다. 성적이 없으면 성적 입력 후 확인으로 남긴다. 과목을 검색해 추가하고, ×로 빼며, 끌어서 다른 학기로 옮긴다.
        </p>
        <button
          className="rounded-full border border-line bg-white px-4 py-2 text-sm"
          type="button"
          onClick={() =>
            setState((prev) => ({
              ...prev,
              placements: defaultState().placements,
              extraCredit: { ...defaultState().extraCredit },
            }))
          }
        >
          권장 계획 다시 넣기
        </button>
      </div>
      {report.warnings.length > 0 ? (
        <ul className="mb-4 space-y-2">
          {report.warnings.map((item) => (
            <li key={item.id} className={item.tone === "bad" ? "rounded-xl bg-[#f8e4e0] px-3 py-2 text-sm" : "rounded-xl bg-clay px-3 py-2 text-sm"}>
              {item.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 rounded-xl bg-moss px-3 py-2 text-sm">배치 경고가 없다.</p>
      )}

      <div className="flex gap-4 overflow-x-auto pb-3">
        {TERMS.map((term) => {
          const items = state.placements.filter((item) => item.term === term.id);
          const credits = report.termCredits[term.id];
          const check = report.extraCredit.find((item) => item.termId === term.id);
          const raised = Boolean(state.extraCredit[term.id]);
          const cap = term.kind === "regular" ? state.targets.regularCreditCap + (raised ? 3 : 0) : null;
          const over = cap !== null && credits > cap;
          const eligibility =
            term.kind !== "regular" || !check || check.status === "na"
              ? ""
              : check.status === "unknown"
                ? "성적 입력 후 확인"
                : check.status === "eligible"
                  ? `직전 ${check.credits}학점 · 평점 ${check.gpa?.toFixed(2)} · 추가학점 가능`
                  : `직전 ${check.credits}학점 · 평점 ${check.gpa?.toFixed(2) ?? "-"} · 추가학점 불가`;
          return (
            <section
              key={term.id}
              className="planner-col"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const id = event.dataTransfer.getData("text/plain");
                if (id) place(id, term.id);
              }}
            >
              <header className="flex items-baseline justify-between">
                <h3 className="font-semibold">{term.label}</h3>
                <span className={over ? "text-sm font-semibold text-[#8d3b32]" : "text-sm tabular-nums"}>{credits}{cap !== null ? `/${cap}` : ""}학점</span>
              </header>
              {term.kind === "regular" ? (
                <label className="flex items-center gap-1 px-2 pt-2 text-xs">
                  <input
                    type="checkbox"
                    checked={raised}
                    onChange={(event) =>
                      setState((prev) => ({
                        ...prev,
                        extraCredit: { ...prev.extraCredit, [term.id]: event.target.checked },
                      }))
                    }
                  />
                  추가학점
                </label>
              ) : (
                <p className="px-2 pt-2 text-xs text-stone-500">계절학기</p>
              )}
              {eligibility ? <p className="px-2 text-xs leading-4 text-stone-600">{eligibility}</p> : null}
              <div className="mt-2 space-y-2">
                {items.length === 0 ? <p className="text-sm text-stone-400">비어 있음</p> : null}
                {items.map((item) => {
                  const course = byId.get(item.courseId);
                  if (!course) return null;
                  return (
                    <div
                      key={item.courseId}
                      className={warned.has(course.id) ? "chip warn" : "chip"}
                      draggable
                      onDragStart={(event) => event.dataTransfer.setData("text/plain", course.id)}
                      onClick={() => setOpenId(course.id)}
                    >
                      <span className="block text-sm font-medium">{course.name}</span>
                      <span className="mt-1 block text-xs text-stone-500">
                        {course.credits}학점 · {STATUS_LABEL[item.status]}
                        {item.grade ? ` · ${item.grade}` : ""}
                        {term.id === "26-w" && SNU_WINTER_IDS.has(course.id) ? " · 서울대 교직" : ""}
                      </span>
                      <button
                        className="chip-x"
                        type="button"
                        aria-label={`${course.name} 빼기`}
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
            </section>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_18rem]">
        <section className="rounded-2xl border border-line bg-white p-4">
          <div className="flex flex-wrap gap-2">
            <input
              className="min-w-48 flex-1 rounded-lg border border-line px-3 py-2"
              placeholder="과목명 또는 학수번호"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <select className="rounded-lg border border-line px-3 py-2" value={addTerm} onChange={(event) => setAddTerm(event.target.value as TermId)}>
              {TERMS.map((term) => (
                <option key={term.id} value={term.id}>{term.label}에 넣기</option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["all", "edutech", "english", "teaching"] as const).map((key) => (
              <button
                key={key}
                className={group === key ? "rounded-full bg-pine px-3 py-1 text-sm text-white" : "rounded-full bg-sand px-3 py-1 text-sm"}
                type="button"
                onClick={() => setGroup(key)}
              >
                {key === "all" ? "전체" : GROUP_LABELS[key]}
              </button>
            ))}
          </div>
          <ul className="mt-3 max-h-80 divide-y divide-line overflow-auto">
            {catalog.map((course) => {
              const item = placed.get(course.id);
              return (
                <li key={course.id}>
                  <button className="flex w-full items-center justify-between gap-3 py-2 text-left" type="button" onClick={() => place(course.id, addTerm)}>
                    <span>
                      <span className="block text-sm font-medium">{course.name}</span>
                      <span className="text-xs text-stone-500">{course.code} · {course.division} · {course.yearTerm} · {course.credits}학점</span>
                    </span>
                    <span className="shrink-0 rounded border border-[#036b3f] px-2 py-1 text-xs text-[#036b3f]">{item ? "이동" : "추가"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <aside className="rounded-2xl border border-line bg-sand p-4">
          {openCourse && openPlacement ? (
            <div className="space-y-3">
              <h3 className="font-semibold">{openCourse.name}</h3>
              <p className="text-sm leading-6 text-stone-600">{openCourse.note}</p>
              <label className="block text-sm">
                학기
                <select className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2" value={openPlacement.term} onChange={(event) => patch(openCourse.id, { term: event.target.value as TermId })}>
                  {TERMS.map((term) => <option key={term.id} value={term.id}>{term.label}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                상태
                <select className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2" value={openPlacement.status} onChange={(event) => patch(openCourse.id, { status: event.target.value as PlacementStatus })}>
                  <option value="completed">이수</option>
                  <option value="in_progress">수강 중</option>
                  <option value="planned">계획</option>
                </select>
              </label>
              <label className="block text-sm">
                성적
                <select className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2" value={openPlacement.grade ?? ""} onChange={(event) => patch(openCourse.id, { grade: event.target.value || null })}>
                  <option value="">없음</option>
                  {Object.keys(state.scales.toGpa).map((grade) => <option key={grade}>{grade}</option>)}
                </select>
              </label>
              <div className="space-y-1 text-sm">
                {EDITABLE_TAGS.map((tag) => (
                  <label key={tag} className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={tagsOf(openCourse, state).includes(tag)}
                      onChange={(event) => setTags(openCourse.id, tag, event.target.checked)}
                    />
                    {TAG_LABELS[tag]}
                  </label>
                ))}
              </div>
              <button className="text-sm text-[#8d3b32]" type="button" onClick={() => remove(openCourse.id)}>이 학기에서 빼기</button>
            </div>
          ) : (
            <p className="text-sm leading-6 text-stone-600">과목을 누르면 학기, 성적, 요건 태그를 고친다. 끌어다 다른 학기에 놓을 수도 있다.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
