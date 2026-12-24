import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { getFirebaseServices } from "./firebaseApp.ts";
import { CLOUD_COLLECTION, CLOUD_DATA_DOC, CLOUD_ROADMAP_DOC } from "./firebaseConfig.ts";
import type { CloudRoadmapDoc } from "./syncHelpers.ts";
import { parseCloudDoc, stripUndefined } from "./syncHelpers.ts";
import type { SnapshotPayload, SyncBackend, SyncUser } from "./syncBackend.ts";

function roadmapRef(uid: string) {
  const { db } = getFirebaseServices();
  return doc(db, CLOUD_COLLECTION, uid, CLOUD_DATA_DOC, CLOUD_ROADMAP_DOC);
}

function toSyncUser(user: User): SyncUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    getIdToken: (forceRefresh) => user.getIdToken(forceRefresh),
  };
}

function shouldFallbackToRedirect(err: unknown): boolean {
  const code = err && typeof err === "object" && "code" in err ? String((err as { code: unknown }).code) : "";
  return code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment";
}

export function createFirebaseBackend(): SyncBackend {
  const { auth } = getFirebaseServices();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  return {
    async start() {
      try {
        await getRedirectResult(auth);
      } catch {
        // Redirect leftovers should not block the rest of the app.
      }
    },
    getCurrentUser() {
      return auth.currentUser ? toSyncUser(auth.currentUser) : null;
    },
    onAuth(callback) {
      return onAuthStateChanged(auth, (user) => {
        callback(user ? toSyncUser(user) : null);
      });
    },
    async signIn() {
      try {
        await signInWithPopup(auth, provider);
      } catch (err) {
        if (shouldFallbackToRedirect(err)) {
          await signInWithRedirect(auth, provider);
          return;
        }
        throw err;
      }
    },
    async signOut() {
      await signOut(auth);
    },
    async readDoc(uid) {
      const snap = await getDoc(roadmapRef(uid));
      if (!snap.exists()) return null;
      return parseCloudDoc(snap.data());
    },
    async writeDoc(uid, payload: CloudRoadmapDoc) {
      await setDoc(roadmapRef(uid), stripUndefined(payload));
    },
    listen(uid, onNext, onError) {
      return onSnapshot(
        roadmapRef(uid),
        (snap) => {
          const payload: SnapshotPayload = {
            exists: snap.exists(),
            data: snap.exists() ? snap.data() : null,
            hasPendingWrites: snap.metadata.hasPendingWrites,
          };
          onNext(payload);
        },
        (err) => onError(err),
      );
    },
  };
}
