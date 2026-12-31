import { COURSE_MAP } from "../data/catalog.ts";
import type { AppState, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import { evaluate, filled, metricById, type Report } from "./engine.ts";
import { isSharedTerm, stateForPlan } from "./plans.ts";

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

export type CourseCue = "edu" | "teach" | "eng" | null;

export interface TermCreditCell {
  termId: TermId;
  label: string;
  credits: number;
  regularCap: number;
  extraCap: number;
  overRegular: boolean;
  overExtra: boolean;
  season: boolean;
}

export interface RequirementCell {
  id: string;
  label: string;
  value: number;
  target: number;
  met: boolean;
}

export interface PlanCompareColumn {
  planId: string;
  name: string;
  termCredits: TermCreditCell[];
  requirements: RequirementCell[];
  graduatesBy282: boolean;
  gradTerm: string | null;
}

export interface CourseDiff {
  courseId: string;
  name: string;
  kind: "only" | "moved";
  byPlan: Record<string, TermId | null>;
}

export interface TermCourseItem {
  courseId: string;
  name: string;
  credits: number;
  cue: CourseCue;
  differs: boolean;
  label: string | null;
}

export interface TermPlanList {
  planId: string;
  name: string;
  credits: number;
  overRegular: boolean;
  overExtra: boolean;
  courses: TermCourseItem[];
}

export interface TermCompareSection {
  termId: TermId;
  label: string;
  shared: boolean;
  sameAcrossPlans: boolean;
  season: boolean;
  plans: TermPlanList[];
}

export interface PlanComparison {
  columns: PlanCompareColumn[];
  diffs: CourseDiff[];
  terms: TermCompareSection[];
  diffCount: number;
}

function courseMeta(state: AppState, courseId: string) {
  const custom = state.customCourses.find((course) => course.id === courseId);
  const catalog = COURSE_MAP.get(courseId);
  return {
    name: custom?.name ?? catalog?.name ?? courseId,
    credits: custom?.credits ?? catalog?.credits ?? 0,
  };
}

export function courseCue(courseId: string): CourseCue {
  if (EDUTECH_REQUIRED_IDS.has(courseId)) return "edu";
  if (TEACHING_PLAN_IDS.has(courseId)) return "teach";
  if (ENGLISH_REQUIRED_IDS.has(courseId)) return "eng";
  return null;
}

function termLabel(termId: TermId) {
  return TERMS.find((term) => term.id === termId)?.label ?? termId;
}

function requirementCells(state: AppState, report: Report): RequirementCell[] {
  const required = metricById(report, "edutech-required");
  const elective = metricById(report, "edutech-elective");
  const english = metricById(report, "english");
  const teaching = metricById(report, "teaching-total");
  const total = metricById(report, "total");
  return [
    { id: "edutech-required", label: "교육공학 전필", value: filled(required.credits!.bucket), target: 21, met: filled(required.credits!.bucket) >= 21 },
    { id: "edutech-elective", label: "교육공학 전선", value: filled(elective.credits!.bucket), target: state.targets.edutechElective, met: filled(elective.credits!.bucket) >= state.targets.edutechElective },
    { id: "english", label: "영어교육", value: filled(english.credits!.bucket), target: state.targets.englishMajor, met: filled(english.credits!.bucket) >= state.targets.englishMajor },
    { id: "teaching-total", label: "교직", value: filled(teaching.credits!.bucket), target: state.targets.teachingTotal, met: filled(teaching.credits!.bucket) >= state.targets.teachingTotal },
    { id: "total", label: "전체", value: filled(total.credits!.bucket), target: state.targets.totalCredits, met: filled(total.credits!.bucket) >= state.targets.totalCredits },
  ];
}

export function graduatesBy282(report: Report): boolean {
  const step = report.simulation.steps.find((item) => item.termId === "28-2");
  return Boolean(step && step.totalOk && step.eduOk && step.engOk && step.teachOk);
}

function differenceLabel(
  courseId: string,
  termId: TermId,
  planId: string,
  maps: Map<string, Map<string, TermId>>,
  planIds: string[],
): string | null {
  const others = planIds.filter((id) => id !== planId);
  const otherTerms = others.map((id) => maps.get(id)?.get(courseId) ?? null);
  if (otherTerms.every((term) => term === termId)) return null;
  const elsewhere = [...new Set(otherTerms.filter((term): term is TermId => Boolean(term) && term !== termId))];
  if (elsewhere.length) return `다른 학기: ${elsewhere.map(termLabel).join(", ")}`;
  return "이 안에만";
}

export function comparePlans(state: AppState, planIds: string[]): PlanComparison {
  const ids = planIds.filter((id, index) => planIds.indexOf(id) === index).slice(0, 3);
  const regularCap = state.targets.regularCreditCap;
  const extraCap = regularCap + state.targets.extraCreditBonus;
  const columns: PlanCompareColumn[] = ids.flatMap((planId) => {
    const plan = state.plans.find((item) => item.id === planId);
    if (!plan) return [];
    const planState = stateForPlan(state, planId);
    const report = evaluate(planState);
    const termCredits: TermCreditCell[] = TERMS.map((term) => {
      const credits = report.termCredits[term.id];
      const season = term.kind !== "regular";
      return {
        termId: term.id,
        label: term.label,
        credits,
        regularCap,
        extraCap,
        overRegular: !season && credits > regularCap,
        overExtra: !season && credits > extraCap,
        season,
      };
    });
    return [
      {
        planId: plan.id,
        name: plan.name,
        termCredits,
        requirements: requirementCells(planState, report),
        graduatesBy282: graduatesBy282(report),
        gradTerm: report.simulation.gradTerm,
      },
    ];
  });

  const maps = new Map<string, Map<string, TermId>>();
  for (const column of columns) {
    const plan = state.plans.find((item) => item.id === column.planId);
    maps.set(column.planId, new Map((plan?.placements ?? []).map((item) => [item.courseId, item.term])));
  }
  const courseIds = new Set<string>();
  for (const map of maps.values()) {
    for (const courseId of map.keys()) courseIds.add(courseId);
  }

  const diffs: CourseDiff[] = [];
  for (const courseId of courseIds) {
    const termsForCourse = columns.map((column) => maps.get(column.planId)?.get(courseId) ?? null);
    const present = termsForCourse.filter((term) => term !== null);
    const uniqueTerms = new Set(present);
    const missingSomewhere = present.length !== columns.length;
    const moved = uniqueTerms.size > 1;
    if (!missingSomewhere && !moved) continue;
    const byPlan: Record<string, TermId | null> = {};
    columns.forEach((column, index) => {
      byPlan[column.planId] = termsForCourse[index];
    });
    diffs.push({
      courseId,
      name: courseMeta(state, courseId).name,
      kind: missingSomewhere ? "only" : "moved",
      byPlan,
    });
  }
  diffs.sort((a, b) => a.name.localeCompare(b.name, "ko"));

  const terms: TermCompareSection[] = TERMS.flatMap((term) => {
    const planLists: TermPlanList[] = columns.map((column) => {
      const plan = state.plans.find((item) => item.id === column.planId);
      const credit = column.termCredits.find((item) => item.termId === term.id);
      const courses = (plan?.placements ?? [])
        .filter((item) => item.term === term.id)
        .map((item) => {
          const meta = courseMeta(state, item.courseId);
          const label = differenceLabel(item.courseId, term.id, column.planId, maps, columns.map((entry) => entry.planId));
          return {
            courseId: item.courseId,
            name: meta.name,
            credits: meta.credits,
            cue: courseCue(item.courseId),
            differs: Boolean(label),
            label,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, "ko"));
      return {
        planId: column.planId,
        name: column.name,
        credits: credit?.credits ?? 0,
        overRegular: Boolean(credit?.overRegular),
        overExtra: Boolean(credit?.overExtra),
        courses,
      };
    });
    if (planLists.every((list) => list.courses.length === 0)) return [];
    const signatures = planLists.map((list) => list.courses.map((course) => course.courseId).join("|"));
    return [
      {
        termId: term.id,
        label: term.label,
        shared: isSharedTerm(term.id),
        sameAcrossPlans: signatures.every((value) => value === signatures[0]),
        season: term.kind !== "regular",
        plans: planLists,
      },
    ];
  });

  return { columns, diffs, terms, diffCount: diffs.length };
}
