import { defaultState } from "../data/content.ts";
import type { AppState } from "../data/types.ts";
import { buildCloudDoc, type CloudRoadmapDoc } from "./syncHelpers.ts";
import type { SnapshotPayload, SyncBackend, SyncUser } from "./syncBackend.ts";

export type SyncMockMode = "connected" | "conflict";

const MOCK_USER: SyncUser = {
  uid: "mock-user",
  displayName: "유경",
  email: "yukyung@example.com",
  photoURL: null,
  getIdToken: async () => "mock-token",
};

function editedState(grade: string): AppState {
  const state = defaultState();
  state.placements = state.placements.map((item, index) =>
    index === 0 ? { ...item, grade } : item,
  );
  return state;
}

export function mockModeFromSearch(search: string): SyncMockMode | null {
  const mode = new URLSearchParams(search).get("syncMock");
  if (mode === "connected" || mode === "conflict") return mode;
  return null;
}

export function seedMockLocalState(mode: SyncMockMode) {
  if (mode !== "conflict") return;
  const key = "yukyung-roadmap-v3";
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, JSON.stringify(editedState("A+")));
  localStorage.setItem("yukyung-roadmap-v3-saved-at", String(Date.now() - 60_000));
}

export function createMockBackend(mode: SyncMockMode): SyncBackend {
  let user: SyncUser | null = MOCK_USER;
  let cloud: CloudRoadmapDoc | null =
    mode === "conflict" ? buildCloudDoc(editedState("B+"), Date.now() - 3_600_000) : buildCloudDoc(defaultState(), Date.now() - 120_000);
  const authListeners = new Set<(user: SyncUser | null) => void>();
  const docListeners = new Set<(payload: SnapshotPayload) => void>();
  const debug = {
    connectCount: 0,
    listenCount: 0,
    writeCount: 0,
    mode,
  };
  (window as Window & { __roadmapSyncDebug?: typeof debug }).__roadmapSyncDebug = debug;

  function emitDoc() {
    const payload: SnapshotPayload = {
      exists: Boolean(cloud),
      data: cloud,
      hasPendingWrites: false,
    };
    for (const listener of docListeners) listener(payload);
  }

  return {
    async start() {
      return;
    },
    getCurrentUser() {
      return user;
    },
    onAuth(callback) {
      authListeners.add(callback);
      queueMicrotask(() => callback(user));
      const refresh = window.setInterval(() => {
        if (user) callback(user);
      }, 800);
      return () => {
        authListeners.delete(callback);
        window.clearInterval(refresh);
      };
    },
    async signIn() {
      user = MOCK_USER;
      for (const listener of authListeners) listener(user);
    },
    async signOut() {
      user = null;
      for (const listener of authListeners) listener(null);
    },
    async readDoc() {
      debug.connectCount += 1;
      return cloud;
    },
    async writeDoc(_uid, payload) {
      debug.writeCount += 1;
      cloud = payload;
      queueMicrotask(() => emitDoc());
    },
    listen(_uid, onNext) {
      debug.listenCount += 1;
      docListeners.add(onNext);
      queueMicrotask(() =>
        onNext({
          exists: Boolean(cloud),
          data: cloud,
          hasPendingWrites: false,
        }),
      );
      return () => {
        docListeners.delete(onNext);
      };
    },
  };
}
