import { COURSE_MAP } from "../data/catalog.ts";
import type { AppState, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import { evaluate, filled, metricById, type Report } from "./engine.ts";
import { stateForPlan } from "./plans.ts";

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

export interface PlanComparison {
  columns: PlanCompareColumn[];
  diffs: CourseDiff[];
}

function courseName(state: AppState, courseId: string): string {
  const custom = state.customCourses.find((course) => course.id === courseId);
  return custom?.name ?? COURSE_MAP.get(courseId)?.name ?? courseId;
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

  const maps = columns.map((column) => {
    const plan = state.plans.find((item) => item.id === column.planId);
    return new Map((plan?.placements ?? []).map((item) => [item.courseId, item.term]));
  });
  const courseIds = new Set<string>();
  for (const map of maps) {
    for (const courseId of map.keys()) courseIds.add(courseId);
  }

  const diffs: CourseDiff[] = [];
  for (const courseId of courseIds) {
    const terms = maps.map((map) => map.get(courseId) ?? null);
    const present = terms.filter((term) => term !== null);
    const uniqueTerms = new Set(present);
    const missingSomewhere = present.length !== columns.length;
    const moved = uniqueTerms.size > 1;
    if (!missingSomewhere && !moved) continue;
    const byPlan: Record<string, TermId | null> = {};
    columns.forEach((column, index) => {
      byPlan[column.planId] = terms[index];
    });
    diffs.push({
      courseId,
      name: courseName(state, courseId),
      kind: missingSomewhere ? "only" : "moved",
      byPlan,
    });
  }

  diffs.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return { columns, diffs };
}
