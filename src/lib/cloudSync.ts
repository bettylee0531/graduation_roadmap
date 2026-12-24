import type { AppState } from "../data/types.ts";
import { backupLocalSnapshot, readLastSavedAt, saveState } from "./storage.ts";
import type { SyncBackend, SyncUser } from "./syncBackend.ts";
import {
  MAX_PERMISSION_RETRIES,
  buildCloudDoc,
  decideFirstSync,
  friendlyAuthError,
  isRetryableSyncError,
  parseCloudDoc,
  retryDelayMs,
  shouldApplyRemote,
  shouldIgnoreAuthRefresh,
  shouldRetryConnectOnResume,
  statesEqual,
  summarizeState,
  type CloudRoadmapDoc,
  type StateSummary,
} from "./syncHelpers.ts";

export type SyncStatus = "signed-out" | "connecting" | "saving" | "synced" | "error";

export type ConflictPrompt = {
  local: StateSummary;
  cloud: StateSummary;
};

export type SyncSnapshot = {
  user: Pick<SyncUser, "uid" | "displayName" | "email" | "photoURL"> | null;
  status: SyncStatus;
  lastSyncedAt: number | null;
  conflict: ConflictPrompt | null;
  errorMessage: string | null;
};

export type CloudSyncOptions = {
  backend: SyncBackend;
  getLocalState: () => AppState;
  applyRemoteState: (state: AppState) => void;
  onChange: (snapshot: SyncSnapshot) => void;
  onToast?: (message: string) => void;
};

function sleep(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function publicUser(user: SyncUser | null): SyncSnapshot["user"] {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function isStale(err: unknown) {
  return err instanceof Error && err.message === "stale";
}

export function createCloudSync(options: CloudSyncOptions) {
  let user: SyncUser | null = null;
  let status: SyncStatus = "signed-out";
  let lastSyncedAt: number | null = null;
  let conflict: ConflictPrompt | null = null;
  let errorMessage: string | null = null;
  let pendingCloud: CloudRoadmapDoc | null = null;

  let activeUid: string | null = null;
  let connected = false;
  let connecting = false;
  let generation = 0;
  let unsubAuth: (() => void) | null = null;
  let unsubDoc: (() => void) | null = null;
  let writeTimer: number | null = null;
  let listenRetryTimer: number | null = null;
  let listenRetries = 0;
  let lastWritten: CloudRoadmapDoc | null = null;
  let lastAppliedUpdatedAt = 0;
  let localDirty = false;
  let applyingRemote = false;
  let sessionReadyUid: string | null = null;
  let disposed = false;

  function emit() {
    options.onChange({
      user: publicUser(user),
      status,
      lastSyncedAt,
      conflict,
      errorMessage,
    });
  }

  function setStatus(next: SyncStatus, message: string | null = null) {
    status = next;
    errorMessage = message;
    emit();
  }

  function clearWriteTimer() {
    if (writeTimer != null) {
      window.clearTimeout(writeTimer);
      writeTimer = null;
    }
  }

  function clearListenRetry() {
    if (listenRetryTimer != null) {
      window.clearTimeout(listenRetryTimer);
      listenRetryTimer = null;
    }
  }

  function detachListener() {
    if (unsubDoc) {
      unsubDoc();
      unsubDoc = null;
    }
  }

  function disconnect(keepUser: boolean) {
    generation += 1;
    connecting = false;
    connected = false;
    localDirty = false;
    clearWriteTimer();
    clearListenRetry();
    detachListener();
    listenRetries = 0;
    conflict = null;
    pendingCloud = null;
    if (!keepUser) {
      activeUid = null;
      sessionReadyUid = null;
      lastWritten = null;
      lastAppliedUpdatedAt = 0;
      user = null;
      lastSyncedAt = null;
      setStatus("signed-out");
    }
  }

  async function ensureToken(current: SyncUser, forceRefresh: boolean, gen: number) {
    if (gen !== generation) throw new Error("stale");
    const live = options.backend.getCurrentUser();
    if (!live || live.uid !== current.uid) {
      const err = new Error("signed out") as Error & { code: string };
      err.code = "unauthenticated";
      throw err;
    }
    await live.getIdToken(forceRefresh);
    if (gen !== generation) throw new Error("stale");
    return live;
  }

  async function withRetry<T>(current: SyncUser, gen: number, op: (live: SyncUser) => Promise<T>): Promise<T> {
    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= MAX_PERMISSION_RETRIES; attempt += 1) {
      if (gen !== generation) throw new Error("stale");
      try {
        const live = await ensureToken(current, attempt > 0, gen);
        return await op(live);
      } catch (err) {
        lastErr = err;
        if (gen !== generation || isStale(err)) throw err;
        if (!isRetryableSyncError(err) || attempt === MAX_PERMISSION_RETRIES) throw err;
        setStatus("connecting");
        await sleep(retryDelayMs(attempt));
      }
    }
    throw lastErr;
  }

  function applyCloudState(doc: CloudRoadmapDoc) {
    applyingRemote = true;
    options.applyRemoteState(doc.state);
    saveState(doc.state);
    lastAppliedUpdatedAt = doc.updatedAt || Date.now();
    lastSyncedAt = doc.updatedAt || Date.now();
    applyingRemote = false;
  }

  async function writeCloud(current: SyncUser, state: AppState, gen: number) {
    const payload = buildCloudDoc(state, Date.now());
    lastWritten = payload;
    setStatus("saving");
    await withRetry(current, gen, async (live) => {
      await options.backend.writeDoc(live.uid, payload);
    });
    lastSyncedAt = payload.updatedAt;
    lastAppliedUpdatedAt = payload.updatedAt;
    localDirty = false;
    if (gen === generation) setStatus("synced");
  }

  function attachListener(current: SyncUser, gen: number) {
    detachListener();
    unsubDoc = options.backend.listen(
      current.uid,
      (payload) => {
        if (gen !== generation || !user || user.uid !== current.uid) return;
        connected = true;
        listenRetries = 0;
        if (conflict) return;
        if (!payload.exists) {
          if (status !== "saving") setStatus("synced");
          return;
        }
        const remote = parseCloudDoc(payload.data);
        if (!remote) return;
        const local = options.getLocalState();
        if (
          !shouldApplyRemote({
            remote,
            lastWritten,
            lastAppliedUpdatedAt,
            local,
            hasPendingWrites: payload.hasPendingWrites,
            localDirty,
          })
        ) {
          if (status !== "saving" && status !== "connecting") setStatus("synced");
          if (remote.updatedAt) lastSyncedAt = remote.updatedAt;
          return;
        }
        applyCloudState(remote);
        setStatus("synced");
      },
      (err) => {
        if (gen !== generation) return;
        detachListener();
        connected = false;
        if (!user || user.uid !== current.uid) return;
        if (!isRetryableSyncError(err) || listenRetries >= MAX_PERMISSION_RETRIES) {
          setStatus("error", "계정 기록을 불러오지 못했습니다. 다시 시도해 주세요.");
          return;
        }
        const wait = retryDelayMs(listenRetries);
        listenRetries += 1;
        setStatus("connecting");
        clearListenRetry();
        listenRetryTimer = window.setTimeout(() => {
          void retryListener(current, gen);
        }, wait);
      },
    );
  }

  async function retryListener(current: SyncUser, gen: number) {
    if (gen !== generation || !user || user.uid !== current.uid) return;
    try {
      await ensureToken(current, true, gen);
      if (gen !== generation) return;
      attachListener(current, gen);
    } catch (err) {
      if (gen !== generation || isStale(err)) return;
      if (!isRetryableSyncError(err) || listenRetries >= MAX_PERMISSION_RETRIES) {
        setStatus("error", "계정 기록을 불러오지 못했습니다. 다시 시도해 주세요.");
        return;
      }
      const wait = retryDelayMs(listenRetries);
      listenRetries += 1;
      setStatus("connecting");
      listenRetryTimer = window.setTimeout(() => {
        void retryListener(current, gen);
      }, wait);
    }
  }

  async function finishFirstSync(current: SyncUser, gen: number, cloud: CloudRoadmapDoc | null) {
    const local = options.getLocalState();

    if (sessionReadyUid === current.uid) {
      if (cloud && !statesEqual(local, cloud.state) && cloud.updatedAt >= lastAppliedUpdatedAt && !localDirty) {
        applyCloudState(cloud);
      } else if (localDirty) {
        await writeCloud(current, local, gen);
      }
      sessionReadyUid = current.uid;
      attachListener(current, gen);
      connected = true;
      if (gen === generation && status !== "saving") setStatus("synced");
      return;
    }

    const decision = decideFirstSync(local, cloud?.state ?? null);
    if (decision === "conflict" && cloud) {
      pendingCloud = cloud;
      conflict = {
        local: summarizeState(local, readLastSavedAt()),
        cloud: summarizeState(cloud.state, cloud.updatedAt || null),
      };
      attachListener(current, gen);
      connected = true;
      setStatus("connecting");
      return;
    }

    if (decision === "upload" || !cloud) {
      await writeCloud(current, local, gen);
    } else if (!statesEqual(local, cloud.state)) {
      backupLocalSnapshot(local);
      applyCloudState(cloud);
    } else {
      lastAppliedUpdatedAt = cloud.updatedAt;
      lastSyncedAt = cloud.updatedAt || Date.now();
    }

    sessionReadyUid = current.uid;
    attachListener(current, gen);
    connected = true;
    if (gen === generation) setStatus("synced");
  }

  async function connect(current: SyncUser, force = false) {
    if (disposed) return;
    if (!force && connecting) return;
    if (!force && connected && activeUid === current.uid && unsubDoc) return;

    const gen = ++generation;
    connecting = true;
    connected = false;
    activeUid = current.uid;
    user = current;
    conflict = null;
    pendingCloud = null;
    clearListenRetry();
    detachListener();
    setStatus("connecting");

    try {
      const cloud = await withRetry(current, gen, async (live) => options.backend.readDoc(live.uid));
      if (gen !== generation) return;
      await finishFirstSync(current, gen, cloud);
    } catch (err) {
      if (gen !== generation || isStale(err)) return;
      connected = false;
      setStatus("error", "계정 기록에 연결하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      if (gen === generation) connecting = false;
    }
  }

  function handleAuth(next: SyncUser | null) {
    if (disposed) return;
    if (!next) {
      disconnect(false);
      return;
    }
    if (
      shouldIgnoreAuthRefresh({
        nextUid: next.uid,
        activeUid,
        connecting,
        connected,
      })
    ) {
      user = next;
      emit();
      return;
    }
    user = next;
    void connect(next);
  }

  async function flushWrite() {
    clearWriteTimer();
    if (!user || !connected || conflict || applyingRemote) return;
    const current = user;
    const gen = generation;
    try {
      await writeCloud(current, options.getLocalState(), gen);
    } catch (err) {
      if (gen !== generation || isStale(err)) return;
      setStatus("error", "계정에 저장하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  function scheduleWrite() {
    if (applyingRemote || !user || conflict) return;
    localDirty = true;
    if (!connected) return;
    setStatus("saving");
    clearWriteTimer();
    writeTimer = window.setTimeout(() => {
      void flushWrite();
    }, 600);
  }

  function onResume() {
    if (
      !shouldRetryConnectOnResume({
        signedIn: Boolean(user),
        connected,
        connecting,
      })
    ) {
      return;
    }
    if (user) void connect(user);
  }

  function onVisibility() {
    if (document.visibilityState === "visible") onResume();
  }

  async function start() {
    await options.backend.start();
    unsubAuth = options.backend.onAuth(handleAuth);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onResume);
  }

  return {
    start,
    dispose() {
      disposed = true;
      disconnect(false);
      unsubAuth?.();
      unsubAuth = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onResume);
    },
    notifyLocalState() {
      scheduleWrite();
    },
    isApplyingRemote() {
      return applyingRemote;
    },
    async signIn() {
      try {
        await options.backend.signIn();
      } catch (err) {
        const message = friendlyAuthError(err);
        if (message) options.onToast?.(message);
      }
    },
    async signOut() {
      try {
        if (user && connected && localDirty) await flushWrite();
      } catch {
        // Local data stays even if the last upload fails.
      }
      disconnect(false);
      await options.backend.signOut();
    },
    async syncNow() {
      if (!user) return;
      if (!connected) {
        await connect(user, true);
        return;
      }
      await flushWrite();
    },
    async retry() {
      if (!user) return;
      listenRetries = 0;
      await connect(user, true);
    },
    async resolveConflict(choice: "cloud" | "local") {
      if (!user || !pendingCloud) return;
      const current = user;
      const gen = generation;
      const local = options.getLocalState();
      backupLocalSnapshot(local);
      conflict = null;
      try {
        if (choice === "cloud") applyCloudState(pendingCloud);
        else await writeCloud(current, local, gen);
        pendingCloud = null;
        sessionReadyUid = current.uid;
        if (!unsubDoc) attachListener(current, gen);
        connected = true;
        setStatus("synced");
      } catch {
        setStatus("error", "선택한 기록을 맞추지 못했습니다. 다시 시도해 주세요.");
      }
    },
  };
}

export type CloudSync = ReturnType<typeof createCloudSync>;
