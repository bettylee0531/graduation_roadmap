import { defaultState, DEFAULT_PLAN_ID, DEFAULT_PLAN_NAME, makePlan } from "../data/content.ts";
import type { AppState, Course, CoursePlan, DateItem, Placement, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";
import { parsePlan, reconcilePlans } from "./plans.ts";

export const STORAGE_KEY = "yukyung-roadmap-v3";
export const LAST_SAVED_KEY = "yukyung-roadmap-v3-saved-at";
export const BACKUP_KEY = "yukyung-roadmap-v3-before-cloud";
const LEGACY_KEYS = ["yukyung-roadmap-v2"];

const TERM_IDS = new Set(TERMS.map((term) => term.id));

export function loadState(): { state: AppState; error: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? LEGACY_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    if (!raw) return { state: defaultState(), error: null };
    return { state: normalize(JSON.parse(raw)), error: null };
  } catch {
    return { state: defaultState(), error: "저장된 기록을 읽지 못해 처음 계획으로 열었습니다." };
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(LAST_SAVED_KEY, String(Date.now()));
}

export function readLastSavedAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SAVED_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function backupLocalSnapshot(state: AppState) {
  localStorage.setItem(
    BACKUP_KEY,
    JSON.stringify({
      savedAt: Date.now(),
      state,
    }),
  );
}

function isTermId(value: string): value is TermId {
  return TERM_IDS.has(value as TermId);
}

function upgradeTargets(
  base: AppState["targets"],
  saved: Partial<AppState["targets"]> | undefined,
): AppState["targets"] {
  const targets = { ...base, ...saved };
  if (saved?.engBasicCourses === 9 && saved?.engBasicCredits === 27) {
    targets.engBasicCourses = 7;
    targets.engBasicCredits = 21;
  }
  delete (targets as AppState["targets"] & { englishRequiredInside?: number }).englishRequiredInside;
  delete (targets as AppState["targets"] & { englishElective?: number }).englishElective;
  return targets;
}

function parsePlacements(value: unknown): Placement[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Placement>;
    if (typeof row.courseId !== "string" || typeof row.term !== "string" || !isTermId(row.term)) return [];
    const status = row.status === "completed" || row.status === "in_progress" || row.status === "planned" ? row.status : "planned";
    return [{ courseId: row.courseId, term: row.term, status, grade: row.grade ?? null }];
  });
}

function parsePlans(value: unknown, now: number): CoursePlan[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const fallback = index === 0 ? DEFAULT_PLAN_NAME : `${String.fromCharCode(65 + Math.min(index, 25))}안`;
    const parsed = parsePlan(item, fallback, now);
    if (!parsed) return [];
    return [
      {
        ...parsed,
        placements: parsePlacements(parsed.placements),
      },
    ];
  });
}

export function normalize(value: unknown): AppState {
  if (!value || typeof value !== "object") throw new Error("형식이 아닙니다.");
  const parsed = value as Partial<AppState> & { version?: number };
  const hasPlacements = Array.isArray(parsed.placements);
  const hasPlans = Array.isArray(parsed.plans) && parsed.plans.length > 0;
  if (!hasPlacements && !hasPlans) throw new Error("수강 계획이 없습니다.");
  const base = defaultState();
  const now = 0;
  const legacyPlacements = hasPlacements ? parsePlacements(parsed.placements) : [];
  let plans = parsePlans(parsed.plans, now);
  if (!plans.length) {
    plans = [makePlan(DEFAULT_PLAN_ID, DEFAULT_PLAN_NAME, legacyPlacements, now)];
  }
  const selectedPlanId =
    typeof parsed.selectedPlanId === "string" && plans.some((plan) => plan.id === parsed.selectedPlanId)
      ? parsed.selectedPlanId
      : plans[0].id;
  const selected = plans.find((plan) => plan.id === selectedPlanId) ?? plans[0];
  const placements = hasPlacements ? legacyPlacements : selected.placements;
  const dates: DateItem[] = Array.isArray(parsed.dates)
    ? parsed.dates.filter((item) => item && typeof item.id === "string" && typeof item.date === "string" && typeof item.title === "string")
    : base.dates;
  const customCourses: Course[] = Array.isArray(parsed.customCourses) ? parsed.customCourses : [];
  return reconcilePlans({
    version: 3,
    placements,
    plans,
    selectedPlanId,
    customCourses,
    targets: upgradeTargets(base.targets, parsed.targets),
    scales: {
      to100: { ...base.scales.to100, ...parsed.scales?.to100 },
      toGpa: { ...base.scales.toGpa, ...parsed.scales?.toGpa },
    },
    nonCredit: { ...base.nonCredit, ...parsed.nonCredit },
    tagOverrides: parsed.tagOverrides ?? {},
    extraCredit: { ...base.extraCredit, ...parsed.extraCredit },
    termCaps: parsed.termCaps ?? {},
    englishScores: { ...base.englishScores, ...parsed.englishScores },
    dates,
  }, now);
}
