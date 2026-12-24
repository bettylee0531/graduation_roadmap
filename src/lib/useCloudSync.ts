import { useEffect, useRef, useState } from "react";
import type { AppState } from "../data/types.ts";
import { createCloudSync, type CloudSync, type SyncSnapshot } from "./cloudSync.ts";
import { createMockBackend, mockModeFromSearch } from "./mockBackend.ts";
import type { SyncBackend } from "./syncBackend.ts";

const EMPTY: SyncSnapshot = {
  user: null,
  status: "signed-out",
  lastSyncedAt: null,
  conflict: null,
  errorMessage: null,
};

export function useCloudSync(options: {
  state: AppState;
  setState: (value: AppState | ((prev: AppState) => AppState)) => void;
  onToast: (message: string) => void;
}) {
  const [snapshot, setSnapshot] = useState<SyncSnapshot>(EMPTY);
  const stateRef = useRef(options.state);
  const setStateRef = useRef(options.setState);
  const toastRef = useRef(options.onToast);
  const syncRef = useRef<CloudSync | null>(null);
  const applyingRef = useRef(false);
  const hydratedRef = useRef(false);
  stateRef.current = options.state;
  setStateRef.current = options.setState;
  toastRef.current = options.onToast;

  useEffect(() => {
    let cancelled = false;
    let sync: CloudSync | null = null;
    const mockMode = mockModeFromSearch(window.location.search);

    async function boot() {
      const backend: SyncBackend = mockMode
        ? createMockBackend(mockMode)
        : (await import("./firebaseBackend.ts")).createFirebaseBackend();
      if (cancelled) return;
      sync = createCloudSync({
        backend,
        getLocalState: () => stateRef.current,
        applyRemoteState: (next) => {
          applyingRef.current = true;
          setStateRef.current(next);
        },
        onChange: setSnapshot,
        onToast: (message) => toastRef.current(message),
      });
      syncRef.current = sync;
      await sync.start();
    }

    void boot();
    return () => {
      cancelled = true;
      sync?.dispose();
      syncRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    if (applyingRef.current) {
      applyingRef.current = false;
      return;
    }
    syncRef.current?.notifyLocalState();
  }, [options.state]);

  return {
    snapshot,
    signIn: () => syncRef.current?.signIn(),
    signOut: () => syncRef.current?.signOut(),
    syncNow: () => syncRef.current?.syncNow(),
    retry: () => syncRef.current?.retry(),
    resolveConflict: (choice: "cloud" | "local") => syncRef.current?.resolveConflict(choice),
  };
}
