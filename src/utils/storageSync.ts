import {
  computeTotalPoints,
  createInitialProgress,
  evaluateDailyReset,
  getLocalDateKey,
  type UserProgressState,
} from './muslimLogic';

const STORAGE_KEY = 'muslim_pwa_progress_v1';

export function loadLocalProgress(): UserProgressState {
  const todayKey = getLocalDateKey();
  const fallback = createInitialProgress(todayKey);
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    const merged: UserProgressState = {
      ...fallback,
      ...parsed,
      adhkarProgress:
        parsed.adhkarProgress && typeof parsed.adhkarProgress === 'object'
          ? parsed.adhkarProgress
          : {},
      completedWirdIds: Array.isArray(parsed.completedWirdIds) ? parsed.completedWirdIds : [],
      completedHadithIds: Array.isArray(parsed.completedHadithIds) ? parsed.completedHadithIds : [],
      completedStoryIds: Array.isArray(parsed.completedStoryIds) ? parsed.completedStoryIds : [],
      completedDhikrTodayIds: Array.isArray(parsed.completedDhikrTodayIds)
        ? parsed.completedDhikrTodayIds
        : [],
      adhkarPoints: typeof parsed.adhkarPoints === 'number' ? parsed.adhkarPoints : 0,
      tasbihPoints: typeof parsed.tasbihPoints === 'number' ? parsed.tasbihPoints : 0,
    };
    merged.totalPoints = computeTotalPoints(merged);
    return evaluateDailyReset(merged, todayKey);
  } catch {
    return fallback;
  }
}

export function saveLocalProgress(state: UserProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeRemoteAndLocalProgress(
  local: UserProgressState,
  remote: Partial<UserProgressState> | null
): UserProgressState {
  if (!remote) return local;

  const completedHadithIds = Array.from(
    new Set([...(local.completedHadithIds || []), ...(remote.completedHadithIds || [])])
  ).slice(0, 100);
  const completedStoryIds = Array.from(
    new Set([...(local.completedStoryIds || []), ...(remote.completedStoryIds || [])])
  ).slice(0, 100);
  const completedWirdIds = Array.from(
    new Set([...(local.completedWirdIds || []), ...(remote.completedWirdIds || [])])
  ).slice(0, 60);

  const wirdPoints = Math.max(local.wirdPoints, remote.wirdPoints ?? 0);
  const hadithPoints = Math.max(local.hadithPoints, remote.hadithPoints ?? 0);
  const storiesPoints = Math.max(local.storiesPoints, remote.storiesPoints ?? 0);
  const adhkarPoints = Math.max(local.adhkarPoints, remote.adhkarPoints ?? 0);
  const tasbihPoints = Math.max(local.tasbihPoints, remote.tasbihPoints ?? 0);

  return {
    ...local,
    uid: remote.uid || local.uid,
    displayName: remote.displayName || local.displayName,
    stage: remote.stage || local.stage,
    streak: Math.max(local.streak, remote.streak ?? 0),
    lastActiveDate:
      (remote.lastActiveDate || '') > local.lastActiveDate
        ? remote.lastActiveDate || ''
        : local.lastActiveDate,
    wirdPoints,
    hadithPoints,
    storiesPoints,
    adhkarPoints,
    tasbihPoints,
    totalPoints: computeTotalPoints({
      wirdPoints,
      hadithPoints,
      storiesPoints,
      adhkarPoints,
      tasbihPoints,
    }),
    completedWirdIds,
    completedHadithIds,
    completedStoryIds,
    tasbihCount: Math.max(local.tasbihCount, remote.tasbihCount ?? 0),
    tasbihTarget: remote.tasbihTarget ?? local.tasbihTarget,
    quranBookmarkSurah: local.quranBookmarkSurah !== 1 ? local.quranBookmarkSurah : (remote.quranBookmarkSurah ?? 1),
    quranBookmarkAyah: local.quranBookmarkAyah !== 1 ? local.quranBookmarkAyah : (remote.quranBookmarkAyah ?? 1),
  };
}
