import { describe, expect, it } from "vitest";
import { defaultState } from "../src/data/content.ts";
import { comparePlans } from "../src/lib/compare.ts";
import { evaluate } from "../src/lib/engine.ts";
import {
  addEmptyPlan,
  deletePlan,
  duplicateSelectedPlan,
  isSharedTerm,
  reconcilePlans,
  selectPlan,
} from "../src/lib/plans.ts";
import { normalize } from "../src/lib/storage.ts";

function oldSinglePlanState() {
  const current = defaultState();
  const { plans: _plans, selectedPlanId: _selected, ...legacy } = current;
  return {
    ...legacy,
    version: 2,
    placements: current.placements.map((item) =>
      item.courseId === "BHGA18033" ? { ...item, grade: "A+" } : item,
    ),
  };
}

describe("여러 수강 계획", () => {
  it("예전 한 가지 계획은 A안으로 옮기고 내용을 지킨다", () => {
    const next = normalize(oldSinglePlanState());
    expect(next.version).toBe(3);
    expect(next.plans).toHaveLength(1);
    expect(next.plans[0].name).toBe("A안");
    expect(next.selectedPlanId).toBe(next.plans[0].id);
    expect(next.placements).toHaveLength(defaultState().placements.length);
    expect(next.placements.find((item) => item.courseId === "BHGA18033")?.grade).toBe("A+");
    expect(next.plans[0].placements.find((item) => item.courseId === "BHGA18033")?.grade).toBe("A+");
  });

  it("예전 계정 기록도 A안으로 맞춘다", () => {
    const next = normalize({
      state: oldSinglePlanState(),
      updatedAt: 10,
      schemaVersion: 1,
    }.state);
    expect(next.plans[0].name).toBe("A안");
    expect(next.placements.some((item) => item.term === "27-1")).toBe(true);
  });

  it("복사한 새 안은 앞으로의 계획을 그대로 가져온다", () => {
    const copied = duplicateSelectedPlan(defaultState(), 100);
    expect(copied.plans.map((plan) => plan.name)).toEqual(["A안", "B안"]);
    expect(copied.selectedPlanId).toBe(copied.plans[1].id);
    const futureA = copied.plans[0].placements.filter((item) => !isSharedTerm(item.term));
    const futureB = copied.plans[1].placements.filter((item) => !isSharedTerm(item.term));
    expect(futureB).toEqual(futureA);

    const moved = reconcilePlans({
      ...copied,
      placements: copied.placements.map((item) =>
        item.courseId === "BHGA26015" ? { ...item, term: "28-2" } : item,
      ),
    }, 200);
    expect(moved.plans[1].placements.find((item) => item.courseId === "BHGA26015")?.term).toBe("28-2");
    expect(moved.plans[0].placements.find((item) => item.courseId === "BHGA26015")?.term).toBe("27-2");
  });

  it("새 안은 이미 들은 학기만 남기고 앞으로의 칸은 비운다", () => {
    const next = addEmptyPlan(defaultState(), 50);
    expect(next.plans[1].name).toBe("B안");
    expect(next.placements.every((item) => isSharedTerm(item.term))).toBe(true);
    expect(next.placements.some((item) => item.term === "26-1")).toBe(true);
    expect(next.placements.some((item) => item.term === "26-2")).toBe(true);
    expect(next.plans[0].placements.some((item) => item.term === "27-1")).toBe(true);
  });

  it("한 안에서 고친 성적은 다른 안에도 같다", () => {
    let state = duplicateSelectedPlan(defaultState(), 10);
    state = selectPlan(state, state.plans[0].id);
    state = reconcilePlans({
      ...state,
      placements: state.placements.map((item) =>
        item.courseId === "BHGA18033" ? { ...item, grade: "B+" } : item,
      ),
    }, 20);
    expect(state.plans[0].placements.find((item) => item.courseId === "BHGA18033")?.grade).toBe("B+");
    expect(state.plans[1].placements.find((item) => item.courseId === "BHGA18033")?.grade).toBe("B+");

    state = reconcilePlans({
      ...state,
      placements: state.placements.map((item) =>
        item.courseId === "BHFA04265" ? { ...item, grade: "A", status: "completed" } : item,
      ),
    }, 30);
    const other = selectPlan(state, state.plans[1].id);
    expect(other.placements.find((item) => item.courseId === "BHFA04265")?.grade).toBe("A");
    expect(evaluate(other).gpa.overall).toBeTruthy();
  });

  it("마지막 안은 지우지 않는다", () => {
    const only = defaultState();
    expect(deletePlan(only, only.selectedPlanId).plans).toHaveLength(1);
    const two = duplicateSelectedPlan(only, 10);
    expect(deletePlan(two, two.selectedPlanId).plans).toHaveLength(1);
    expect(deletePlan(two, two.selectedPlanId).plans[0].name).toBe("A안");
  });

  it("비교하면 학점이 다른 과목과 졸업 여부를 보여 준다", () => {
    let state = duplicateSelectedPlan(defaultState(), 10);
    state = reconcilePlans({
      ...state,
      placements: state.placements
        .map((item) => (item.courseId === "BHGA26015" ? { ...item, term: "28-2" as const } : item))
        .filter((item) => item.courseId !== "BHGA11881"),
    }, 20);
    const comparison = comparePlans(state, [state.plans[0].id, state.plans[1].id]);
    expect(comparison.columns).toHaveLength(2);
    expect(comparison.columns[0].requirements.map((item) => item.label)).toEqual([
      "교육공학 전필",
      "교육공학 전선",
      "영어교육",
      "교직",
      "전체",
    ]);
    expect(comparison.columns[0].requirements.find((item) => item.id === "edutech-required")?.target).toBe(21);
    expect(comparison.columns[0].requirements.find((item) => item.id === "edutech-elective")?.target).toBe(29);
    expect(comparison.columns[0].requirements.find((item) => item.id === "english")?.target).toBe(50);
    expect(comparison.columns[0].requirements.find((item) => item.id === "teaching-total")?.target).toBe(22);
    expect(comparison.columns[0].requirements.find((item) => item.id === "total")?.target).toBe(198);
    expect(comparison.columns[0].graduatesBy282).toBe(false);
    expect(comparison.diffs.some((item) => item.courseId === "BHGA26015" && item.kind === "moved")).toBe(true);
    expect(comparison.diffs.some((item) => item.courseId === "BHGA11881" && item.kind === "only")).toBe(true);
    expect(comparison.diffCount).toBe(2);
    const term282 = comparison.columns[1].termCredits.find((item) => item.termId === "28-2");
    expect(term282?.regularCap).toBe(19);
    expect(term282?.extraCap).toBe(22);

    const shared = comparison.terms.find((item) => item.termId === "26-1");
    expect(shared?.shared).toBe(true);
    expect(shared?.sameAcrossPlans).toBe(true);
    expect(comparison.terms.some((item) => item.termId === "27-w")).toBe(false);

    const term272A = comparison.terms.find((item) => item.termId === "27-2")?.plans.find((item) => item.planId === state.plans[0].id);
    const moved = term272A?.courses.find((item) => item.courseId === "BHGA26015");
    expect(moved?.differs).toBe(true);
    expect(moved?.label).toBe("다른 학기: 2028-2");

    const term281A = comparison.terms.find((item) => item.termId === "28-1")?.plans.find((item) => item.planId === state.plans[0].id);
    const onlyA = term281A?.courses.find((item) => item.courseId === "BHGA11881");
    expect(onlyA?.differs).toBe(true);
    expect(onlyA?.label).toBe("이 안에만");
    expect(onlyA?.credits).toBe(3);
  });
});
