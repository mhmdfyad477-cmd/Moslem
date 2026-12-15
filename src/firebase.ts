import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  computeTotalPoints,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type StageId,
  type UserProgressState,
} from './utils/muslimLogic';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const BOOTSTRAP_ADMIN_EMAIL = 'mhmdfyad477@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function logOut() {
  return signOut(auth);
}

function clampStringArray(items: string[], maxLen: number): string[] {
  return items
    .filter((id) => typeof id === 'string' && id.trim().length > 0)
    .map((id) => id.trim().slice(0, 80))
    .slice(0, maxLen);
}

function buildSanitizedPayload(user: User, state: UserProgressState) {
  const displayName = (user.displayName || state.displayName || 'مستخدم مُسلِم').trim().slice(0, 80) || 'مستخدم مُسلِم';
  const wirdPoints = Math.min(1000000, Math.max(0, Math.floor(state.wirdPoints)));
  const hadithPoints = Math.min(1000000, Math.max(0, Math.floor(state.hadithPoints)));
  const storiesPoints = Math.min(1000000, Math.max(0, Math.floor(state.storiesPoints)));
  const adhkarPoints = Math.min(1000000, Math.max(0, Math.floor(state.adhkarPoints)));
  const tasbihPoints = Math.min(1000000, Math.max(0, Math.floor(state.tasbihPoints)));
  const totalPoints = computeTotalPoints({
    wirdPoints,
    hadithPoints,
    storiesPoints,
    adhkarPoints,
    tasbihPoints,
  });
  const stage: StageId =
    state.stage === 'shaban' || state.stage === 'ramadan' ? state.stage : 'rajab';

  return {
    displayName,
    stage,
    streak: Math.min(10000, Math.max(0, Math.floor(state.streak))),
    lastActiveDate: /^\d{4}-\d{2}-\d{2}$/.test(state.lastActiveDate) ? state.lastActiveDate : '',
    wirdPoints,
    hadithPoints,
    storiesPoints,
    adhkarPoints,
    tasbihPoints,
    totalPoints,
    completedWirdIds: clampStringArray(state.completedWirdIds, 60),
    completedHadithIds: clampStringArray(state.completedHadithIds, 100),
    completedStoryIds: clampStringArray(state.completedStoryIds, 100),
    tasbihCount: Math.min(10000000, Math.max(0, Math.floor(state.tasbihCount))),
    tasbihTarget: Math.min(100000, Math.max(0, Math.floor(state.tasbihTarget))),
    quranBookmarkSurah: Math.min(114, Math.max(1, Math.floor(state.quranBookmarkSurah))),
    quranBookmarkAyah: Math.min(286, Math.max(1, Math.floor(state.quranBookmarkAyah))),
  };
}

export async function syncUserProgressToFirestore(
  user: User,
  state: UserProgressState
): Promise<void> {
  if (!user.uid || !user.emailVerified) return;

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const payload = buildSanitizedPayload(user, state);

  let existsSnap = false;
  try {
    const snap = await getDoc(userRef);
    existsSnap = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  try {
    if (!existsSnap) {
      await setDoc(userRef, {
        uid: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsSnap ? OperationType.UPDATE : OperationType.CREATE, userPath);
  }

  // Store email in isolated PII subcollection (/users/{uid}/private/info)
  if (user.email && user.email.length >= 3 && user.email.length <= 120) {
    const privatePath = `users/${user.uid}/private/info`;
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    let privateExists = false;
    try {
      const pSnap = await getDoc(privateRef);
      privateExists = pSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }

    try {
      if (!privateExists) {
        await setDoc(privateRef, {
          uid: user.uid,
          email: user.email.slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email: user.email.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        privateExists ? OperationType.UPDATE : OperationType.CREATE,
        privatePath
      );
    }
  }
}

export async function loadUserProgressFromFirestore(
  uid: string
): Promise<Partial<UserProgressState> | null> {
  if (!uid) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم مُسلِم',
      stage:
        data.stage === 'shaban' || data.stage === 'ramadan' ? data.stage : 'rajab',
      streak: typeof data.streak === 'number' ? data.streak : 0,
      lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : '',
      wirdPoints: typeof data.wirdPoints === 'number' ? data.wirdPoints : 0,
      hadithPoints: typeof data.hadithPoints === 'number' ? data.hadithPoints : 0,
      storiesPoints: typeof data.storiesPoints === 'number' ? data.storiesPoints : 0,
      adhkarPoints: typeof data.adhkarPoints === 'number' ? data.adhkarPoints : 0,
      tasbihPoints: typeof data.tasbihPoints === 'number' ? data.tasbihPoints : 0,
      totalPoints: typeof data.totalPoints === 'number' ? data.totalPoints : 0,
      completedWirdIds: Array.isArray(data.completedWirdIds) ? data.completedWirdIds : [],
      completedHadithIds: Array.isArray(data.completedHadithIds) ? data.completedHadithIds : [],
      completedStoryIds: Array.isArray(data.completedStoryIds) ? data.completedStoryIds : [],
      tasbihCount: typeof data.tasbihCount === 'number' ? data.tasbihCount : 0,
      tasbihTarget: typeof data.tasbihTarget === 'number' ? data.tasbihTarget : 33,
      quranBookmarkSurah:
        typeof data.quranBookmarkSurah === 'number' ? data.quranBookmarkSurah : 1,
      quranBookmarkAyah:
        typeof data.quranBookmarkAyah === 'number' ? data.quranBookmarkAyah : 1,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAP_ADMIN_EMAIL) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchTopUsersByCategory(
  category: LeaderboardCategory
): Promise<LeaderboardEntry[]> {
  const fieldMap: Record<LeaderboardCategory, string> = {
    total: 'totalPoints',
    wird: 'wirdPoints',
    hadith: 'hadithPoints',
    stories: 'storiesPoints',
    streak: 'streak',
  };
  const orderField = fieldMap[category] || 'totalPoints';
  const path = 'users';

  try {
    const q = query(collection(db, 'users'), orderBy(orderField, 'desc'), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم مُسلِم',
        stage:
          data.stage === 'shaban' || data.stage === 'ramadan' ? data.stage : 'rajab',
        streak: typeof data.streak === 'number' ? data.streak : 0,
        wirdPoints: typeof data.wirdPoints === 'number' ? data.wirdPoints : 0,
        hadithPoints: typeof data.hadithPoints === 'number' ? data.hadithPoints : 0,
        storiesPoints: typeof data.storiesPoints === 'number' ? data.storiesPoints : 0,
        adhkarPoints: typeof data.adhkarPoints === 'number' ? data.adhkarPoints : 0,
        tasbihPoints: typeof data.tasbihPoints === 'number' ? data.tasbihPoints : 0,
        totalPoints: typeof data.totalPoints === 'number' ? data.totalPoints : 0,
        lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWinnerContactEmail(userId: string): Promise<string | null> {
  const path = `users/${userId}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'private', 'info'));
    if (!snap.exists()) return null;
    const email = snap.data().email;
    return typeof email === 'string' ? email : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
