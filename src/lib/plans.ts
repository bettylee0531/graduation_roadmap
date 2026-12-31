import { clonePlacements, DEFAULT_PLAN_ID, DEFAULT_PLAN_NAME, makePlan } from "../data/content.ts";
import type { AppState, CoursePlan, Placement, TermId } from "../data/types.ts";
import { SHARED_TERM_IDS } from "../data/types.ts";

const SHARED_TERMS = new Set<TermId>(SHARED_TERM_IDS);
const PLAN_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function isSharedTerm(term: TermId): boolean {
  return SHARED_TERMS.has(term);
}

export function sharedPlacementsOf(placements: Placement[]): Placement[] {
  return placements.filter((item) => isSharedTerm(item.term)).map((item) => ({ ...item }));
}

export function futurePlacementsOf(placements: Placement[]): Placement[] {
  return placements.filter((item) => !isSharedTerm(item.term)).map((item) => ({ ...item }));
}

export function nextPlanName(plans: CoursePlan[]): string {
  const used = new Set(plans.map((plan) => plan.name));
  for (const letter of PLAN_LETTERS) {
    const name = `${letter}안`;
    if (!used.has(name)) return name;
  }
  return `${plans.length + 1}안`;
}

export function createPlanId(): string {
  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function selectedPlan(state: AppState): CoursePlan {
  return state.plans.find((plan) => plan.id === state.selectedPlanId) ?? state.plans[0];
}

function placementsKey(placements: Placement[]): string {
  return JSON.stringify(
    [...placements]
      .map((item) => [item.courseId, item.term, item.status, item.grade] as const)
      .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])),
  );
}

function collectSharedGrades(plans: CoursePlan[], working: Placement[]): Map<string, string | null> {
  const grades = new Map<string, string | null>();
  const workingIds = new Set(working.map((item) => item.courseId));
  for (const plan of plans) {
    for (const item of plan.placements) {
      if (!workingIds.has(item.courseId) && item.grade) grades.set(item.courseId, item.grade);
    }
  }
  for (const item of working) grades.set(item.courseId, item.grade);
  return grades;
}

function applySharedToPlan(plan: CoursePlan, shared: Placement[], grades: Map<string, string | null>, now: number): CoursePlan {
  const sharedIds = new Set(shared.map((item) => item.courseId));
  const future = plan.placements
    .filter((item) => !isSharedTerm(item.term) && !sharedIds.has(item.courseId))
    .map((item) => {
      if (!grades.has(item.courseId)) return { ...item };
      const grade = grades.get(item.courseId) ?? null;
      return { ...item, grade };
    });
  const nextPlacements = [...shared.map((item) => ({ ...item })), ...future];
  const changed = placementsKey(plan.placements) !== placementsKey(nextPlacements);
  return {
    ...plan,
    placements: nextPlacements,
    updatedAt: changed ? now : plan.updatedAt,
  };
}

export function reconcilePlans(state: AppState, now = Date.now()): AppState {
  const plans = state.plans.length
    ? state.plans.map((plan) => ({ ...plan, placements: clonePlacements(plan.placements) }))
    : [makePlan(DEFAULT_PLAN_ID, DEFAULT_PLAN_NAME, state.placements, now)];
  const selectedId = plans.some((plan) => plan.id === state.selectedPlanId) ? state.selectedPlanId : plans[0].id;
  const selectedIndex = plans.findIndex((plan) => plan.id === selectedId);
  const selected = plans[selectedIndex];
  if (placementsKey(state.placements) !== placementsKey(selected.placements)) {
    plans[selectedIndex] = {
      ...selected,
      placements: clonePlacements(state.placements),
      updatedAt: now,
    };
  }
  const current = plans[selectedIndex];
  const shared = sharedPlacementsOf(current.placements).map((item) => {
    if (!item.grade) return item;
    return { ...item, status: item.status === "planned" ? "completed" : item.status };
  });
  const grades = collectSharedGrades(plans, current.placements);
  const synced = plans.map((plan) => applySharedToPlan(plan, shared, grades, now));
  const active = synced.find((plan) => plan.id === selectedId) ?? synced[0];
  return {
    ...state,
    version: 3,
    plans: synced,
    selectedPlanId: active.id,
    placements: clonePlacements(active.placements),
  };
}

export function selectPlan(state: AppState, planId: string): AppState {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) return reconcilePlans(state);
  return reconcilePlans({
    ...state,
    selectedPlanId: plan.id,
    placements: clonePlacements(plan.placements),
  });
}

export function addEmptyPlan(state: AppState, now = Date.now()): AppState {
  const current = reconcilePlans(state, now);
  const plan = makePlan(createPlanId(), nextPlanName(current.plans), sharedPlacementsOf(current.placements), now);
  return reconcilePlans(
    {
      ...current,
      plans: [...current.plans, plan],
      selectedPlanId: plan.id,
      placements: clonePlacements(plan.placements),
    },
    now,
  );
}

export function duplicateSelectedPlan(state: AppState, now = Date.now()): AppState {
  const current = reconcilePlans(state, now);
  const source = selectedPlan(current);
  const plan = makePlan(createPlanId(), nextPlanName(current.plans), source.placements, now);
  return reconcilePlans(
    {
      ...current,
      plans: [...current.plans, plan],
      selectedPlanId: plan.id,
      placements: clonePlacements(plan.placements),
    },
    now,
  );
}

export function renamePlan(state: AppState, planId: string, name: string, now = Date.now()): AppState {
  const trimmed = name.trim();
  if (!trimmed) return reconcilePlans(state, now);
  return reconcilePlans(
    {
      ...state,
      plans: state.plans.map((plan) => (plan.id === planId ? { ...plan, name: trimmed, updatedAt: now } : plan)),
    },
    now,
  );
}

export function deletePlan(state: AppState, planId: string, now = Date.now()): AppState {
  const current = reconcilePlans(state, now);
  if (current.plans.length <= 1) return current;
  const plans = current.plans.filter((plan) => plan.id !== planId);
  if (plans.length === current.plans.length) return current;
  const selectedPlanId = current.selectedPlanId === planId ? plans[0].id : current.selectedPlanId;
  const selected = plans.find((plan) => plan.id === selectedPlanId) ?? plans[0];
  return reconcilePlans(
    {
      ...current,
      plans,
      selectedPlanId: selected.id,
      placements: clonePlacements(selected.placements),
    },
    now,
  );
}

export function restoreRecommendedFuture(state: AppState, recommended: Placement[], extraCredit: AppState["extraCredit"]): AppState {
  const current = reconcilePlans(state);
  const shared = sharedPlacementsOf(current.placements);
  const future = futurePlacementsOf(recommended);
  return reconcilePlans({
    ...current,
    extraCredit: { ...extraCredit },
    placements: [...shared, ...future],
  });
}

export function stateForPlan(state: AppState, planId: string): AppState {
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) return state;
  return {
    ...state,
    selectedPlanId: plan.id,
    placements: clonePlacements(plan.placements),
  };
}

export function parsePlan(value: unknown, fallbackName: string, now: number): CoursePlan | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<CoursePlan>;
  if (typeof raw.id !== "string" || !raw.id) return null;
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : fallbackName;
  const createdAt = typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) ? raw.createdAt : now;
  const updatedAt = typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : createdAt;
  const placements = Array.isArray(raw.placements) ? raw.placements : [];
  return { id: raw.id, name, placements: placements as Placement[], createdAt, updatedAt };
}
