import type { CloudRoadmapDoc } from "./syncHelpers.ts";

export type SyncUser = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
};

export type SnapshotPayload = {
  exists: boolean;
  data: unknown;
  hasPendingWrites: boolean;
};

export type SyncBackend = {
  start: () => Promise<void>;
  getCurrentUser: () => SyncUser | null;
  onAuth: (callback: (user: SyncUser | null) => void) => () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  readDoc: (uid: string) => Promise<CloudRoadmapDoc | null>;
  writeDoc: (uid: string, doc: CloudRoadmapDoc) => Promise<void>;
  listen: (
    uid: string,
    onNext: (payload: SnapshotPayload) => void,
    onError: (err: unknown) => void,
  ) => () => void;
};
