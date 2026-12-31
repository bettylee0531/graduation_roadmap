import { defaultState } from "../data/content.ts";
import type { AppState } from "../data/types.ts";
import { CLOUD_SCHEMA_VERSION } from "./firebaseConfig.ts";
import { normalize } from "./storage.ts";

export const RETRY_DELAYS_MS = [500, 1500, 3000, 6000, 10000] as const;
export const MAX_PERMISSION_RETRIES = 6;

export type FirstSyncDecision = "upload" | "load" | "conflict";

export type StateSummary = {
  placedCount: number;
  gradeCount: number;
  planCount: number;
  savedAt: number | null;
};

export type CloudRoadmapDoc = {
  state: AppState;
  updatedAt: number;
  schemaVersion: number;
};

export function stripUndefined<T>(value: T): T {
  return stripUndefinedInner(value) as T;
}

function stripUndefinedInner(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : stripUndefinedInner(item)));
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (item === undefined) continue;
    out[key] = stripUndefinedInner(item);
  }
  return out;
}

export function canonicalState(state: AppState): string {
  return JSON.stringify(sortValue(normalize(state)));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sortValue(item));
  if (!value || typeof value !== "object") return value;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  const out: Record<string, unknown> = {};
  for (const [key, item] of entries) out[key] = sortValue(item);
  return out;
}

export function statesEqual(a: AppState, b: AppState): boolean {
  return canonicalState(a) === canonicalState(b);
}

export function isUnchangedDefault(state: AppState): boolean {
  return statesEqual(state, defaultState());
}

export function summarizeState(state: AppState, savedAt: number | null = null): StateSummary {
  const normalized = normalize(state);
  return {
    placedCount: normalized.placements.length,
    gradeCount: normalized.placements.filter((item) => Boolean(item.grade)).length,
    planCount: normalized.plans.length,
    savedAt,
  };
}

export function decideFirstSync(local: AppState, cloud: AppState | null): FirstSyncDecision {
  if (!cloud) return "upload";
  if (statesEqual(local, cloud) || isUnchangedDefault(local)) return "load";
  return "conflict";
}

export function parseCloudDoc(value: unknown): CloudRoadmapDoc | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  try {
    const state = normalize(raw.state ?? raw);
    const updatedAt = typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
    const schemaVersion =
      typeof raw.schemaVersion === "number" && Number.isFinite(raw.schemaVersion)
        ? raw.schemaVersion
        : CLOUD_SCHEMA_VERSION;
    return { state, updatedAt, schemaVersion };
  } catch {
    return null;
  }
}

export function buildCloudDoc(state: AppState, updatedAt: number): CloudRoadmapDoc {
  return stripUndefined({
    state: normalize(state),
    updatedAt,
    schemaVersion: CLOUD_SCHEMA_VERSION,
  });
}

export function isEchoSnapshot(options: {
  hasPendingWrites: boolean;
  remote: CloudRoadmapDoc;
  lastWritten: CloudRoadmapDoc | null;
  local: AppState;
}): boolean {
  if (options.hasPendingWrites) return true;
  if (statesEqual(options.remote.state, options.local)) return true;
  if (!options.lastWritten) return false;
  if (options.remote.updatedAt === options.lastWritten.updatedAt) return true;
  return statesEqual(options.remote.state, options.lastWritten.state);
}

export function shouldApplyRemote(options: {
  remote: CloudRoadmapDoc;
  lastWritten: CloudRoadmapDoc | null;
  lastAppliedUpdatedAt: number;
  local: AppState;
  hasPendingWrites: boolean;
  localDirty: boolean;
}): boolean {
  if (isEchoSnapshot(options)) return false;
  if (options.localDirty && options.lastWritten && options.remote.updatedAt <= options.lastWritten.updatedAt) {
    return false;
  }
  if (options.remote.updatedAt && options.remote.updatedAt < options.lastAppliedUpdatedAt) return false;
  return !statesEqual(options.remote.state, options.local);
}

export function errorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

export function isPermissionDenied(err: unknown): boolean {
  const code = errorCode(err);
  const message = err instanceof Error ? err.message : String(err ?? "");
  return (
    code === "permission-denied" ||
    code === "firestore/permission-denied" ||
    code.includes("permission-denied") ||
    /insufficient permissions/i.test(message)
  );
}

export function isRetryableSyncError(err: unknown): boolean {
  if (isPermissionDenied(err)) return true;
  const code = errorCode(err);
  return /unavailable|deadline-exceeded|aborted|cancelled|network-request-failed|internal|unauthenticated/.test(code);
}

export function retryDelayMs(attemptIndex: number): number {
  if (attemptIndex < 0) return RETRY_DELAYS_MS[0];
  if (attemptIndex >= RETRY_DELAYS_MS.length) return RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
  return RETRY_DELAYS_MS[attemptIndex];
}

export function shouldIgnoreAuthRefresh(options: {
  nextUid: string | null;
  activeUid: string | null;
  connecting: boolean;
  connected: boolean;
}): boolean {
  return Boolean(
    options.nextUid &&
      options.activeUid &&
      options.nextUid === options.activeUid &&
      (options.connecting || options.connected),
  );
}

export function shouldRetryConnectOnResume(options: {
  signedIn: boolean;
  connected: boolean;
  connecting: boolean;
}): boolean {
  return options.signedIn && !options.connected && !options.connecting;
}

export function formatSavedAt(savedAt: number | null): string {
  if (!savedAt) return "기록 없음";
  return new Date(savedAt).toLocaleString("ko-KR", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function statusLabel(status: "signed-out" | "connecting" | "saving" | "synced" | "error"): string {
  if (status === "signed-out") return "로그인 안 됨 · 이 기기에만 저장";
  if (status === "connecting") return "연결 중…";
  if (status === "saving") return "저장 중…";
  if (status === "synced") return "동기화됨";
  return "오류 · 다시 시도";
}

export function friendlyAuthError(err: unknown): string {
  const code = errorCode(err);
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  if (code === "auth/unauthorized-domain") {
    return "이 주소에서는 구글 로그인을 쓸 수 없습니다. 졸업 로드맵 주소에서 다시 열어 주세요.";
  }
  if (code === "auth/popup-blocked") {
    return "로그인 창이 막혀 다른 방법으로 다시 시도합니다.";
  }
  if (code === "auth/network-request-failed") {
    return "인터넷 연결을 확인한 뒤 다시 로그인해 주세요.";
  }
  return "로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
}
