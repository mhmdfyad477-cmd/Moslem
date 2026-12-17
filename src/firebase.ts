import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore/lite';
import {
  clampSeasonalPoints,
  computeTotalPoints,
  normalizeContactEmail,
  type LeaderboardCategory,
  type LeaderboardEntry,
  type StageId,
  type UserProgressState,
} from './utils/muslimLogic';

const firebaseConfig = {
  apiKey: 'AIzaSyB9PbCSQxUQAJXWEwGtcsh1QFLpNDHBg6E',
  authDomain: 'moslem-64806.firebaseapp.com',
  projectId: 'moslem-64806',
  storageBucket: 'moslem-64806.firebasestorage.app',
  messagingSenderId: '1063869399307',
  appId: '1:1063869399307:web:2b62491ad30e162b13e20e',
  measurementId: 'G-5SPBQY75WQ',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

export let analytics: Analytics | null = null;
export const analyticsPromise: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isSupported()
        .then((supported) => {
          if (supported) {
            analytics = getAnalytics(app);
            return analytics;
          }
          return null;
        })
        .catch(() => null)
    : Promise.resolve(null);

/**
 * لتخصيص إيميل الأدمن بسهولة:
 * - عيّن متغير البيئة VITE_ADMIN_EMAIL (يمكن الفصل بين أكثر من بريد بفاصلة)،
 * - أو استبدل القيمة الفارغة أدناه ببريد الأدمن مباشرة (مثل 'admin@example.com').
 * عند تركه فارغًا، يُعامل أي حساب مسجّل عبر البريد وكلمة المرور كحساب أدمن في الواجهة،
 * بينما تبقى قواعد firestore.rules هي الحماية الفعلية على الخادم.
 */
export const ADMIN_EMAIL = String(import.meta.env.VITE_ADMIN_EMAIL ?? '').trim().toLowerCase();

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
    isAnonymous?: boolean | null;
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
      isAnonymous: auth.currentUser?.isAnonymous,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  throw new Error(JSON.stringify(errInfo));
}

export async function signInAsAnonymous() {
  return signInAnonymously(auth);
}

export async function signInAdminWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function logOut() {
  return signOut(auth);
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/missing-password':
      return 'يرجى إدخال كلمة المرور.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب في إعدادات Firebase.';
    case 'auth/too-many-requests':
      return 'تم تجاوز عدد المحاولات المسموح به. انتظر قليلًا ثم حاول مجددًا.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'طريقة تسجيل الدخول غير مفعّلة بعد في لوحة Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالشبكة. تحقق من الإنترنت وحاول مجددًا.';
    default:
      return 'تعذر إتمام عملية تسجيل الدخول. حاول مرة أخرى.';
  }
}

export function isPasswordAuthUser(user: User | null): boolean {
  if (!user || user.isAnonymous) return false;
  return user.providerData.some((provider) => provider.providerId === 'password');
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !isPasswordAuthUser(user)) return false;
  if (!ADMIN_EMAIL) return true;

  const allowedEmails = ADMIN_EMAIL.split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const currentEmail = (user.email ?? '').trim().toLowerCase();
  if (currentEmail && allowedEmails.includes(currentEmail)) return true;

  try {
    const snap = await withNetworkTimeout(getDoc(doc(db, 'admins', user.uid)), 'get-admin');
    return snap.exists();
  } catch {
    return false;
  }
}

function clampStringArray(items: string[], maxLen: number): string[] {
  return items
    .filter((id) => typeof id === 'string' && id.trim().length > 0)
    .map((id) => id.trim().slice(0, 80))
    .slice(0, maxLen);
}

function buildSanitizedPayload(user: User, state: UserProgressState) {
  const customName = (state.displayName || '').trim();
  const resolvedName =
    customName && customName !== 'مستخدم مُسلِم'
      ? customName
      : (user.displayName || customName || 'مستخدم مُسلِم').trim();
  const displayName = resolvedName.slice(0, 80) || 'مستخدم مُسلِم';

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
  const seasonal = clampSeasonalPoints(
    state.rajabShabanPoints ?? 0,
    state.ramadanPoints ?? 0,
    totalPoints
  );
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
    rajabShabanPoints: seasonal.rajabShabanPoints,
    ramadanPoints: seasonal.ramadanPoints,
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

const FIRESTORE_TIMEOUT_MS = 12_000;
let usersContactFieldUnsupported = false;

function isPermissionDeniedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const message = 'message' in error ? String((error as { message?: unknown }).message ?? '') : '';
  return code.includes('permission-denied') || message.includes('PERMISSION_DENIED');
}

export function withNetworkTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      reject(new Error(`Firestore request timed out (${label})`));
    }, FIRESTORE_TIMEOUT_MS);
    promise.then(
      (value) => {
        globalThis.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        globalThis.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function syncUserProgressToFirestore(
  user: User,
  state: UserProgressState
): Promise<void> {
  if (!user.uid) return;

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const payload = buildSanitizedPayload(user, state);
  const contactEmail = normalizeContactEmail(state.contactEmail);

  let existsSnap = false;
  let existingHasContactEmail = false;
  try {
    const snap = await withNetworkTimeout(getDoc(userRef), 'get-user');
    existsSnap = snap.exists();
    existingHasContactEmail = existsSnap && typeof snap.data()?.contactEmail === 'string';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const writeUserDoc = async (dataToWrite: Record<string, unknown>) => {
    if (!existsSnap) {
      await withNetworkTimeout(
        setDoc(userRef, {
          uid: user.uid,
          ...dataToWrite,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        'create-user'
      );
    } else {
      await withNetworkTimeout(
        updateDoc(userRef, {
          ...dataToWrite,
          updatedAt: serverTimestamp(),
        }),
        'update-user'
      );
    }
  };

  // Only include contactEmail on users/{uid} when populated (or clearing a previously stored field)
  // and if the deployed Firestore rules accept it.
  const shouldIncludeContactOnUserDoc =
    !usersContactFieldUnsupported && Boolean(contactEmail || existingHasContactEmail);
  const writePayload = shouldIncludeContactOnUserDoc ? { ...payload, contactEmail } : payload;

  try {
    await writeUserDoc(writePayload);
  } catch (error) {
    if (shouldIncludeContactOnUserDoc && isPermissionDeniedError(error)) {
      // Deployed rules have not yet added `contactEmail` to users/{uid}; persist base progress
      // cleanly and rely on /users/{uid}/private/info for the contact email.
      usersContactFieldUnsupported = true;
      try {
        await writeUserDoc(payload);
      } catch (retryError) {
        handleFirestoreError(
          retryError,
          existsSnap ? OperationType.UPDATE : OperationType.CREATE,
          userPath
        );
      }
    } else {
      handleFirestoreError(
        error,
        existsSnap ? OperationType.UPDATE : OperationType.CREATE,
        userPath
      );
    }
  }

  // Also store contact email (or auth email) in isolated PII subcollection (/users/{uid}/private/info)
  // so admins can always read it even before updated users/{uid} rules are published.
  const privateEmail = contactEmail || normalizeContactEmail(user.email);
  if (privateEmail && privateEmail.length >= 3 && privateEmail.length <= 120) {
    const privatePath = `users/${user.uid}/private/info`;
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    let privateExists = false;
    try {
      const pSnap = await withNetworkTimeout(getDoc(privateRef), 'get-private');
      privateExists = pSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }

    try {
      if (!privateExists) {
        await withNetworkTimeout(
          setDoc(privateRef, {
            uid: user.uid,
            email: privateEmail.slice(0, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          'create-private'
        );
      } else {
        await withNetworkTimeout(
          updateDoc(privateRef, {
            email: privateEmail.slice(0, 120),
            updatedAt: serverTimestamp(),
          }),
          'update-private'
        );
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
    const snap = await withNetworkTimeout(getDoc(doc(db, 'users', uid)), 'load-user');
    if (!snap.exists()) return null;
    const data = snap.data();
    let contactEmail = normalizeContactEmail(data.contactEmail);
    if (!contactEmail) {
      try {
        contactEmail = normalizeContactEmail(await fetchWinnerContactEmail(uid));
      } catch {
        // Ignore if private contact record is absent
      }
    }
    const wirdPoints = typeof data.wirdPoints === 'number' ? data.wirdPoints : 0;
    const hadithPoints = typeof data.hadithPoints === 'number' ? data.hadithPoints : 0;
    const storiesPoints = typeof data.storiesPoints === 'number' ? data.storiesPoints : 0;
    const adhkarPoints = typeof data.adhkarPoints === 'number' ? data.adhkarPoints : 0;
    const tasbihPoints = typeof data.tasbihPoints === 'number' ? data.tasbihPoints : 0;
    const totalPoints = computeTotalPoints({
      wirdPoints,
      hadithPoints,
      storiesPoints,
      adhkarPoints,
      tasbihPoints,
    });
    const seasonal = clampSeasonalPoints(
      typeof data.rajabShabanPoints === 'number' ? data.rajabShabanPoints : 0,
      typeof data.ramadanPoints === 'number' ? data.ramadanPoints : 0,
      totalPoints
    );

    return {
      uid: String(data.uid || uid),
      displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم مُسلِم',
      contactEmail,
      stage: data.stage === 'shaban' || data.stage === 'ramadan' ? data.stage : 'rajab',
      streak: typeof data.streak === 'number' ? data.streak : 0,
      lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : '',
      wirdPoints,
      hadithPoints,
      storiesPoints,
      adhkarPoints,
      tasbihPoints,
      rajabShabanPoints: seasonal.rajabShabanPoints,
      ramadanPoints: seasonal.ramadanPoints,
      totalPoints,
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

export async function fetchTopUsersByCategory(
  category: LeaderboardCategory
): Promise<LeaderboardEntry[]> {
  const fieldMap: Record<LeaderboardCategory, string> = {
    total: 'totalPoints',
    rajab_shaban: 'rajabShabanPoints',
    ramadan: 'ramadanPoints',
    wird: 'wirdPoints',
    hadith: 'hadithPoints',
    stories: 'storiesPoints',
    streak: 'streak',
  };
  const orderField = fieldMap[category] || 'totalPoints';
  const path = 'users';

  try {
    const q = query(collection(db, 'users'), orderBy(orderField, 'desc'), limit(10));
    const snap = await withNetworkTimeout(getDocs(q), 'list-top-users');
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم مُسلِم',
        contactEmail: normalizeContactEmail(data.contactEmail),
        stage: data.stage === 'shaban' || data.stage === 'ramadan' ? data.stage : 'rajab',
        streak: typeof data.streak === 'number' ? data.streak : 0,
        wirdPoints: typeof data.wirdPoints === 'number' ? data.wirdPoints : 0,
        hadithPoints: typeof data.hadithPoints === 'number' ? data.hadithPoints : 0,
        storiesPoints: typeof data.storiesPoints === 'number' ? data.storiesPoints : 0,
        adhkarPoints: typeof data.adhkarPoints === 'number' ? data.adhkarPoints : 0,
        tasbihPoints: typeof data.tasbihPoints === 'number' ? data.tasbihPoints : 0,
        rajabShabanPoints:
          typeof data.rajabShabanPoints === 'number' ? data.rajabShabanPoints : 0,
        ramadanPoints: typeof data.ramadanPoints === 'number' ? data.ramadanPoints : 0,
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
    const snap = await withNetworkTimeout(
      getDoc(doc(db, 'users', userId, 'private', 'info')),
      'get-winner-email'
    );
    if (!snap.exists()) return null;
    const email = snap.data().email;
    return typeof email === 'string' ? email : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
