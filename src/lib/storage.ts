import { defaultState } from "../data/content.ts";
import type { AppState } from "../data/types.ts";

export const STORAGE_KEY = "yukyung-roadmap-v2";

export function loadState(): { state: AppState; error: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: defaultState(), error: null };
    return { state: normalize(JSON.parse(raw)), error: null };
  } catch {
    return { state: defaultState(), error: "저장된 기록을 읽지 못해 처음 계획으로 열었습니다." };
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function normalize(value: unknown): AppState {
  if (!value || typeof value !== "object") throw new Error("형식이 아닙니다.");
  const parsed = value as Partial<AppState>;
  if (!Array.isArray(parsed.placements)) throw new Error("수강 계획이 없습니다.");
  const base = defaultState();
  return {
    version: 1,
    placements: parsed.placements.filter(
      (item) => item && typeof item.courseId === "string" && typeof item.term === "string",
    ),
    customCourses: Array.isArray(parsed.customCourses) ? parsed.customCourses : [],
    targets: { ...base.targets, ...(parsed.targets ?? {}) },
    scales: {
      to100: { ...base.scales.to100, ...(parsed.scales?.to100 ?? {}) },
      toGpa: { ...base.scales.toGpa, ...(parsed.scales?.toGpa ?? {}) },
    },
    nonCredit: { ...base.nonCredit, ...(parsed.nonCredit ?? {}) },
    tagOverrides: parsed.tagOverrides ?? {},
    extraCredit: { ...base.extraCredit, ...(parsed.extraCredit ?? {}) },
  };
}
