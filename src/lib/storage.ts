import { defaultState } from "../data/content.ts";
import type { AppState, Course, DateItem, Placement, TermId } from "../data/types.ts";
import { TERMS } from "../data/types.ts";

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

export function normalize(value: unknown): AppState {
  if (!value || typeof value !== "object") throw new Error("형식이 아닙니다.");
  const parsed = value as Partial<AppState> & { version?: number };
  if (!Array.isArray(parsed.placements)) throw new Error("수강 계획이 없습니다.");
  const base = defaultState();
  const placements: Placement[] = parsed.placements.flatMap((item) => {
    if (!item || typeof item.courseId !== "string" || typeof item.term !== "string" || !isTermId(item.term)) return [];
    const status = item.status === "completed" || item.status === "in_progress" || item.status === "planned" ? item.status : "planned";
    return [{ courseId: item.courseId, term: item.term, status, grade: item.grade ?? null }];
  });
  const dates: DateItem[] = Array.isArray(parsed.dates)
    ? parsed.dates.filter((item) => item && typeof item.id === "string" && typeof item.date === "string" && typeof item.title === "string")
    : base.dates;
  const customCourses: Course[] = Array.isArray(parsed.customCourses) ? parsed.customCourses : [];
  return {
    version: 2,
    placements,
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
  };
}
